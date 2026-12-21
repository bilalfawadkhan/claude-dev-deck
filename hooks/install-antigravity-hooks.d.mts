export declare const GROUP: string;
export declare const HOOK_MARKER: string;
export declare const HOOK_EVENTS: string[];
export declare function findNode(): { program: string; binary: string } | undefined;
export declare function withoutOurHooks(config: unknown): Record<string, unknown>;
export declare function withOurHooks(config: unknown, program: string, hookPath: string): Record<string, unknown>;
export declare function isInstalled(home?: string): boolean;
export declare function apply(opts: { uninstall?: boolean; hookSource?: string; home?: string; node?: { program: string; binary: string } }): string;
export declare function refresh(opts: { hookSource?: string; home?: string }): string[];
