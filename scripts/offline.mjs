import { readFile, readdir, writeFile } from "node:fs/promises";

// The prototype has a single Vite entry and no dynamically loaded assets.
const files = await readdir("dist/assets");
const js = files.filter(name => name.endsWith(".js"));
const css = files.filter(name => name.endsWith(".css"));
if (js.length !== 1 || css.length !== 1 || files.length !== 2) {
  throw new Error("Offline build requires one JS file, one stylesheet and no external assets.");
}
const [page, code, styles, license] = await Promise.all(
  ["dist/index.html", "dist/assets/" + js[0], "dist/assets/" + css[0], "node_modules/three/LICENSE"]
    .map(path => readFile(path, "utf8"))
);
const html = page
  .replace(/<script [^>]*src="\.\/assets\/[^"]+"><\/script>/, () =>
    `<script type="module">\n/*\n${license}\n*/\n${code.replace(/<\/script/gi, "<\\/script")}\n</script>`)
  .replace(/<link [^>]*href="\.\/assets\/[^"]+">/, () => `<style>${styles}</style>`);
if (!html.includes("<style>") || !html.includes(license) || html.includes("./assets/")) {
  throw new Error("Could not inline Vite assets.");
}
await writeFile("dist/EXOBIOS.html", html);
