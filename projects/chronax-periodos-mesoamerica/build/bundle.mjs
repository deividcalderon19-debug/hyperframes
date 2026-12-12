// Empaqueta el mundo 3D en dos archivos:
//   assets/vendor/three.umd.js  Three.js sin cambios, con su licencia y envoltura UMD (global THREE)
//   assets/world/world.bundle.js  escenas de Chronax; importan "three" desde el global
// uso: NODE_MODULES=/ruta/a/node_modules node build/bundle.mjs
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { ROOT } from "./timing.mjs";

const NM = path.resolve(process.env.NODE_MODULES || path.join(ROOT, "node_modules"));
const require = createRequire(path.join(NM, "noop.js"));
const esbuild = require("esbuild");
const threeVersion = JSON.parse(
  fs.readFileSync(path.join(NM, "three/package.json"), "utf8"),
).version;

execFileSync(process.execPath, [path.join(ROOT, "build/timing.mjs")], { stdio: "ignore" });

// 1) Three.js → UMD
const three = await esbuild.build({
  stdin: { contents: 'export * from "three";', resolveDir: NM, loader: "js" },
  bundle: true,
  format: "cjs",
  minify: true,
  target: "es2020",
  write: false,
  legalComments: "none",
  nodePaths: [NM],
});
const umd = `/**
 * @license
 * Copyright 2010-2025 Three.js Authors
 * SPDX-License-Identifier: MIT
 * three ${threeVersion}
 */
(function (global, factory) {
  typeof exports === "object" && typeof module !== "undefined" ? factory(exports) :
  typeof define === "function" && define.amd ? define(["exports"], factory) :
  (global = typeof globalThis !== "undefined" ? globalThis : global || self, factory(global.THREE = {}));
})(this, function (exports) {
var module = { exports: exports };
${three.outputFiles[0].text}
if (module.exports !== exports) Object.assign(exports, module.exports);
});
`;
fs.mkdirSync(path.join(ROOT, "assets/vendor"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "assets/vendor/three.umd.js"), umd);

// 2) Escenas → IIFE que lee THREE del global
const threeGlobal = {
  name: "three-global",
  setup(b) {
    b.onResolve({ filter: /^three$/ }, () => ({ path: "three", namespace: "three-global" }));
    b.onLoad({ filter: /.*/, namespace: "three-global" }, () => ({
      contents: "module.exports = globalThis.THREE;",
      loader: "js",
    }));
  },
};
await esbuild.build({
  entryPoints: [path.join(ROOT, "src/world/entry.js")],
  bundle: true,
  format: "iife",
  minify: true,
  target: "es2020",
  outfile: path.join(ROOT, "assets/world/world.bundle.js"),
  plugins: [threeGlobal],
  nodePaths: [NM],
  logLevel: "warning",
});
for (const f of ["assets/vendor/three.umd.js", "assets/world/world.bundle.js"]) {
  console.log(f, (fs.statSync(path.join(ROOT, f)).size / 1024).toFixed(0) + " KB");
}
