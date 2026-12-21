# 雄狮九州

运行 `node scripts/build-preview.mjs` 后，用浏览器打开 `preview/Xiongshi-Jiuzhou.html` 即可离线试玩。加上 `--static` 也会生成 `preview/web/` 静态目录。试玩从打通洛阳的双将队伍开始，可点「从平原开局」另开新档。两路共用一个战役试玩存档，与正式存档分开。

单机三国策略。玩法与界面按 2010 年《傲视天地》的城市、演武、自动战斗和短征战来做，标题与画面是另行绘制的，不使用原作的图像或标志。

用浏览器打开 `index.html`（需要通过本地服务器，以便加载模块）：

```bash
npm test
npm start
```

然后访问 `http://127.0.0.1:4173/`。桌面与 iPhone 横屏都可以玩。进度写在本机 `localStorage`。

规则、公式和每项数字都记在 [docs/DESIGN.md](docs/DESIGN.md)。

战役从平原、洛阳开始。选定国家后，可任选辽东或列侯，两路各有十九关。再往后的地图没有逐格名单，所以不加。规则出处在 [docs/ORIGINAL-RULES.md](docs/ORIGINAL-RULES.md)。
