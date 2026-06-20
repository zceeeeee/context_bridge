import { Platform, generateId } from '@context-bridge/core';
// Dynamic import for cheerio (ESM-only in newer versions)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let cheerioLoad;
async function ensureCheerio() {
    if (!cheerioLoad) {
        const cheerio = await import('cheerio');
        cheerioLoad = cheerio.load;
    }
    return cheerioLoad;
}
/**
 * Parser for HTML conversation exports.
 * Supports:
 *   - ChatGPT "Share" page HTML (conversation-turn structure)
 *   - Generic HTML with role-labeled message blocks
 *   - Plain HTML with sequential message-like content
 */
export class HtmlParser {
    platform = Platform.ChatGPT;
    canParse(data) {
        if (typeof data !== 'string')
            return false;
        const lower = data.toLowerCase();
        return lower.includes('<html') || lower.includes('<!doctype html');
    }
    /**
     * Synchronous parse. Requires cheerio to be pre-loaded via loadCheerio().
     * Throws if cheerio is not available.
     */
    parse(data) {
        if (!cheerioLoad) {
            throw new Error('cheerio not loaded. Call loadCheerio() before parse().');
        }
        if (typeof data !== 'string') {
            throw new Error('HtmlParser expects a string (HTML content)');
        }
        return this.doParse(data, cheerioLoad);
    }
    /**
     * Pre-load cheerio so that synchronous parse() works.
     * Call this once before using ParserRegistry.autoParse() with HTML data.
     */
    async loadCheerio() {
        await ensureCheerio();
    }
    /**
     * Async parse entry point. Guarantees cheerio is loaded before parsing.
     * Preferred over parse() when cheerio may not be loaded yet.
     */
    async parseHtml(html) {
        const load = await ensureCheerio();
        if (!load) {
            throw new Error('Failed to load cheerio');
        }
        return this.doParse(html, load);
    }
    // ==================== Core Parse Logic ====================
    doParse(html, load) {
        const $ = load(html);
        const title = this.extractTitle($);
        const messages = this.extractMessages($);
        if (messages.length === 0) {
            throw new Error('No conversation messages found in HTML');
        }
        return [
            {
                id: generateId(),
                platform: Platform.ChatGPT,
                title,
                messages,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            },
        ];
    }
    // ==================== Title Extraction ====================
    extractTitle($) {
        // og:title meta tag (ChatGPT shares)
        const ogTitle = $('meta[property="og:title"]').attr('content');
        if (ogTitle?.trim())
            return ogTitle.trim();
        // <title> tag
        const titleTag = $('title').text().trim();
        if (titleTag && titleTag !== 'ChatGPT' && titleTag.length > 3)
            return titleTag;
        // First <h1>
        const h1 = $('h1').first().text().trim();
        if (h1)
            return h1;
        return 'Imported HTML Conversation';
    }
    // ==================== Message Extraction ====================
    extractMessages($) {
        // Strategy 1: ChatGPT share page
        const chatgptMessages = this.extractChatGPTSharePage($);
        if (chatgptMessages.length > 0)
            return chatgptMessages;
        // Strategy 2: Generic role-labeled messages
        const labeledMessages = this.extractLabeledMessages($);
        if (labeledMessages.length > 0)
            return labeledMessages;
        // Strategy 3: Alternating blocks
        return this.extractAlternatingBlocks($);
    }
    /**
     * ChatGPT share page format.
     * Uses data attributes, class patterns, or __NEXT_DATA__ script.
     */
    extractChatGPTSharePage($) {
        const messages = [];
        // Pattern A: data-message-author-role attribute
        $('[data-message-author-role]').each((_, el) => {
            const $el = $(el);
            const role = $el.attr('data-message-author-role');
            if (!role)
                return;
            const content = this.cleanText($el.text());
            if (!content)
                return;
            messages.push({ id: generateId(), role: this.mapRole(role), content });
        });
        if (messages.length > 0)
            return messages;
        // Pattern B: conversation turn containers
        const turnSelectors = ['.agent-turn, .human-turn', '[class*="conversation-turn"]', '[class*="message-"]'];
        for (const selector of turnSelectors) {
            const turns = $(selector);
            if (turns.length === 0)
                continue;
            turns.each((_, el) => {
                const $el = $(el);
                const classes = $el.attr('class') ?? '';
                let role = 'user';
                if (classes.includes('agent') || classes.includes('assistant') || classes.includes('bot')) {
                    role = 'assistant';
                }
                else if (classes.includes('human') || classes.includes('user')) {
                    role = 'user';
                }
                const content = this.cleanText($el.text());
                if (!content)
                    return;
                messages.push({ id: generateId(), role, content });
            });
            if (messages.length > 0)
                return messages;
        }
        // Pattern C: __NEXT_DATA__ script tag (Next.js rendered ChatGPT)
        const nextData = $('script#__NEXT_DATA__').html();
        if (nextData) {
            try {
                const parsed = JSON.parse(nextData);
                const conversationData = parsed?.props?.pageProps?.conversation || parsed?.props?.pageProps?.sharingPageData?.conversation;
                if (conversationData?.mapping) {
                    return this.parseMappingFromNextData(conversationData.mapping);
                }
            }
            catch {
                // JSON parse failed, continue
            }
        }
        return messages;
    }
    /**
     * Extract messages from ChatGPT __NEXT_DATA__ mapping structure (BFS).
     */
    parseMappingFromNextData(mapping) {
        const messages = [];
        // Find root node
        let rootId = null;
        for (const [id, node] of Object.entries(mapping)) {
            if (!node.parent && node.children && node.children.length > 0) {
                rootId = id;
                break;
            }
        }
        if (!rootId)
            return messages;
        // BFS
        const queue = [rootId];
        const visited = new Set();
        while (queue.length > 0) {
            const currentId = queue.shift();
            if (visited.has(currentId))
                continue;
            visited.add(currentId);
            const node = mapping[currentId];
            if (!node)
                continue;
            if (node.message) {
                const content = node.message.content.parts?.join('\n') ?? '';
                if (content.trim()) {
                    messages.push({
                        id: generateId(),
                        role: this.mapRole(node.message.author.role),
                        content: content.trim(),
                    });
                }
            }
            if (node.children) {
                queue.push(...node.children);
            }
        }
        return messages;
    }
    /**
     * Extract messages with explicit role labels like "User:" / "Assistant:".
     */
    extractLabeledMessages($) {
        const messages = [];
        const rolePattern = /^(user|human|assistant|ai|bot|system)\s*[:：]/i;
        $('p, div, li, blockquote, section, article').each((_, el) => {
            const text = $(el).text().trim();
            const match = text.match(rolePattern);
            if (!match)
                return;
            const content = this.cleanText(text.slice(match[0].length));
            if (!content)
                return;
            messages.push({
                id: generateId(),
                role: this.mapRole(match[1]),
                content,
            });
        });
        return messages;
    }
    /**
     * Last-resort: alternating block-level elements as user/assistant turns.
     */
    extractAlternatingBlocks($) {
        const messages = [];
        const blocks = $('body').children('div, section, article, main');
        if (blocks.length >= 2) {
            blocks.each((i, el) => {
                const content = this.cleanText($(el).text());
                if (content && content.length > 2) {
                    messages.push({ id: generateId(), role: i % 2 === 0 ? 'user' : 'assistant', content });
                }
            });
            return messages;
        }
        // Fallback: <p> tags
        $('p').each((i, el) => {
            const content = this.cleanText($(el).text());
            if (content && content.length > 2) {
                messages.push({ id: generateId(), role: i % 2 === 0 ? 'user' : 'assistant', content });
            }
        });
        return messages;
    }
    // ==================== Helpers ====================
    mapRole(role) {
        const lower = role.toLowerCase();
        if (lower === 'user' || lower === 'human')
            return 'user';
        if (lower === 'assistant' || lower === 'ai' || lower === 'bot')
            return 'assistant';
        if (lower === 'system')
            return 'system';
        return 'user';
    }
    cleanText(text) {
        return text.replace(/\s+/g, ' ').trim();
    }
}
//# sourceMappingURL=html-parser.js.map