import commonjs from "@rollup/plugin-commonjs";
import nodeResolve from "@rollup/plugin-node-resolve";
import terser from "@rollup/plugin-terser";
import typescript from "@rollup/plugin-typescript";
import path from "node:path";
import url from "node:url";
import fs from "node:fs";

const isWatching = !!process.env.ROLLUP_WATCH;
const sdPlugin = "io.github.bilalfawadkhan.claude-dev-deck.sdPlugin";

/**
 * @type {import('rollup').RollupOptions}
 */
const config = {
	input: "src/plugin.ts",
	output: {
		file: `${sdPlugin}/bin/plugin.js`,
		sourcemap: isWatching,
		sourcemapPathTransform: (relativeSourcePath, sourcemapPath) => {
			return url.pathToFileURL(path.resolve(path.dirname(sourcemapPath), relativeSourcePath)).href;
		}
	},
	plugins: [
		{
			name: "watch-externals",
			buildStart: function () {
				this.addWatchFile(`${sdPlugin}/manifest.json`);
			},
		},
		typescript({
			mapRoot: isWatching ? "./" : undefined
		}),
		nodeResolve({
			browser: false,
			exportConditions: ["node"],
			preferBuiltins: true
		}),
		commonjs(),
		!isWatching && terser(),
		{
			// Ship the Claude Code and Antigravity hook scripts inside the plugin so the "Install hooks" keys can copy them.
			name: "copy-claude-hook",
			writeBundle() {
				fs.mkdirSync(`${sdPlugin}/hooks`, { recursive: true });
				fs.copyFileSync("hooks/claude-hook.mjs", `${sdPlugin}/hooks/claude-hook.mjs`);
				fs.copyFileSync("hooks/claude-statusline.mjs", `${sdPlugin}/hooks/claude-statusline.mjs`);
				fs.copyFileSync("hooks/antigravity-hook.mjs", `${sdPlugin}/hooks/antigravity-hook.mjs`);
			}
		},
		{
			name: "emit-module-package-file",
			generateBundle() {
				this.emitFile({ fileName: "package.json", source: `{ "type": "module" }`, type: "asset" });
			}
		}
	]
};
export default config;
