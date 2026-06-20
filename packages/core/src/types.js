// ==================== Enums ====================
export var Platform;
(function (Platform) {
    Platform["ChatGPT"] = "chatgpt";
    Platform["Claude"] = "claude";
    Platform["Gemini"] = "gemini";
    Platform["Codex"] = "codex";
})(Platform || (Platform = {}));
export var RawStatus;
(function (RawStatus) {
    RawStatus["Pending"] = "pending";
    RawStatus["Parsing"] = "parsing";
    RawStatus["Parsed"] = "parsed";
    RawStatus["Failed"] = "failed";
})(RawStatus || (RawStatus = {}));
export var MessageBlockType;
(function (MessageBlockType) {
    MessageBlockType["Text"] = "text";
    MessageBlockType["Code"] = "code";
    MessageBlockType["Image"] = "image";
    MessageBlockType["File"] = "file";
    MessageBlockType["ToolCall"] = "tool_call";
    MessageBlockType["ToolResult"] = "tool_result";
})(MessageBlockType || (MessageBlockType = {}));
export var MemoryType;
(function (MemoryType) {
    MemoryType["Preference"] = "preference";
    MemoryType["Skill"] = "skill";
    MemoryType["Workflow"] = "workflow";
    MemoryType["Constraint"] = "constraint";
    MemoryType["Decision"] = "decision";
    MemoryType["Project"] = "project";
    MemoryType["Fact"] = "fact";
})(MemoryType || (MemoryType = {}));
export var ProjectStatus;
(function (ProjectStatus) {
    ProjectStatus["Active"] = "active";
    ProjectStatus["Archived"] = "archived";
})(ProjectStatus || (ProjectStatus = {}));
export var ImportStatus;
(function (ImportStatus) {
    ImportStatus["Pending"] = "pending";
    ImportStatus["Running"] = "running";
    ImportStatus["Completed"] = "completed";
    ImportStatus["Failed"] = "failed";
    ImportStatus["Partial"] = "partial";
})(ImportStatus || (ImportStatus = {}));
//# sourceMappingURL=types.js.map