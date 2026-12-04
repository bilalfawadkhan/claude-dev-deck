export declare const HOOK_MARKER: string;
export declare const HOOK_EVENTS: string[];
export declare function withoutOurHooks(settings: unknown): Record<string, unknown>;
export declare function withOurHooks(settings: unknown, hookPath: string): Record<string, unknown>;
export declare function isInstalled(home?: string): boolean;
export declare function apply(opts: { uninstall?: boolean; hookSource?: string; home?: string }): string;
