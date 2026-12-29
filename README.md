# 雨巷 · 潮铃

B1 #01255 · Visual Coding 网页游戏 · 迷宫寻路 · 中等

雨夜送灯，走近路和省灯油有时得选一个。三幅 15 × 11 的地图共用同一套移动、收集与胜负规则。委托、输入、成品和评分表共同构成一道题。

| 想做什么 | 从这里开始 |
|---|---|
| 发题 | 只给作答者 [10182-input.zip](10182-input.zip)，内含 [三轮委托](brief.md)、[玩法说明](input/field-guide.md)、[地图](input/alleys.js) 和 [铃标](input/seal.svg)。保留这四个文件的相对位置。其余材料含答案。 |
| 玩参考游戏 | 完整解压仓库，断网双击 [index.html](index.html)。实测环境为允许本地脚本的 Edge。无需安装、构建、服务器、账号或网络。 |
| 给答案打分 | 用 [20 项评分表](rubric.md) 和 [操作单 A–G](acceptance.md) 检查对方网页与验证说明。相同最优值允许不同走法。下文自动化测试针对本参考实现。 |

**先试一次选路。** 第一巷起点，按 ↓ ↓ → → 取钥，4 步余 27 油。按 Z 撤销，钥匙复原、铜门复锁、余 28 油。按 R 重来，再按 → → → → ↓ ↓ ← ←，8 步取同一把钥匙，余 29 油。多走四步，避开三格积水，省了两点油。

[桌面起点](evidence/desktop.png) · [手机起点](evidence/phone.png) · [窄屏换巷](evidence/compact.png) · [第三巷中途](evidence/moon.png)

## 买方核对这道题

| 订单验收项 | 核对方法 |
|---|---|
| 1　四部分同仓 | 核对上表的四份发题材料、游戏入口和评分表。三巷各有一处起点和一处归舟亭，难度来自路径代价、换门与多目标收集。 |
| 2　干净环境可运行 | 空目录解压后按上方步骤取钥。A、B 查操作与阻挡，C、D 查换门与结算，E、F、G 查通关、触摸和更改输入。对照 [按键记录](evidence/browser-results.txt)、[边界实测](evidence/edge-cases.txt)。 |
| 3　视觉、功能、定量可判 | 视觉 5 项、功能 8 项、定量 7 项。按 C2 走到第 10 步，V3 看门形与文字，F5 查进铃换门，Q4 核对余油 44、收灯 1/2。图示另取 [第 0 步青门开](evidence/phone-tide.png) 与 [第 14 步紫门开、余油 40](evidence/tide.png)。 |
| 4　来源和使用授权 | [来源与授权](SOURCES.md) 逐类列明模拟委托、合成地图、自制图形、代码、外部工具以及结清后买方训练、评测和改写加工的范围。 |
| 5　指定场景，单独制作 | 对照 [独立寻路结果](evidence/bfs-results.txt)。第一巷最短与最省不同，后两巷分别封掉铃、青门或紫门都无解。素材与题目为本单制作，平台全库去重需由平台或买方核查。 |

## 验证计算结果

| 小巷 | 初始油量 | 预算内最短 | 最省油 |
|---|---:|---|---|
| 瓦灯里 | 37 | 31 步耗 37 | 35 步耗 35 |
| 回潮桥 | 54 | 44 步耗 48 | 44 步耗 48 |
| 月照阁 | 74 | 64 步耗 70 | 68 步耗 68 |

只改第一巷预算为 35，原 31 步路线在第 29 步油尽，35 步干路却能恰好进亭。完整方向、预备状态和改法见操作单 D、E、G。实测图可对照 [亭外油尽](evidence/lost.png)、[余油零获胜](evidence/exact-win.png)、[手机通关](evidence/phone-win.png)、[三巷灯明](evidence/all-clear.png) 和 [三格水改干、预算 31](evidence/changed-input.png)。

### 可选复验命令

在有 `index.html` 的根目录执行。前两项只需 Node.js。后两项还需本机 Edge 和 Node.js 可找到的 Playwright。实测 Node.js 24.21.0、Playwright 1.62.1、Edge 159.0.4402.78。请把验证依赖放在目录外，按需设置 NODE_PATH 指向相应 node_modules。只玩游戏或手工验收无需这些工具。

```sh
node tests/checksums.cjs
node tests/bfs.cjs
node tests/browser.cjs
node tests/edge-cases.cjs
```

- [文件清单](SHA256SUMS.txt) 核验除清单自身外的 32 个文件。测试默认不修改原件。需重录时仅在副本上给后三个命令追加 `--record`，再用 `node tests/checksums.cjs --write` 更新清单。
- [独立寻路](tests/bfs.cjs) 只读取输入数据和操作单，按位置、钥匙、已收灯火集合、门态和预算搜索。它能复算六个目标。代入其他方向串或输入文件的示例如下。

```sh
node tests/bfs.cjs --verify 1 short DDRRDDLLDDDDUUUURRUURRRRUURRRRR
node tests/bfs.cjs --verify 2 oil DDDDRRRRUULLUUUULLUURRRRDDDDRRRRRRUULLUURRRR
node tests/bfs.cjs --analyze input/alleys.js
```

`--verify` 依次接巷序、目标（short 最短，oil 最省）、方向串，可在末尾另加地图文件路径。工具只接收无分隔的大写 U、R、D、L，分别为上、右、下、左。其他记号先按答题者的图例转写。它检查动作合法性、入亭资格与目标值。待测网页仍要实际复走。

[浏览器测试](tests/browser.cjs) 对参考游戏做了 404 项断言，含 17 种视口、六种通关顺序、刷新和输入替换。[补充测试](tests/edge-cases.cjs) 在副本改写输入，并对原图、镜像和 10 组变体逐状态核对 484,520 次方向操作。手机为触屏仿真，未测实体手机或其他浏览器。截图启用系统减少动态效果，动效另测。

## 游戏源码与额外体验

[绘图](assets/ink.js) · [控制和规则](assets/play.js) · [布局与动效](assets/rain.css)

- 方向键、WASD、十字按钮、点相邻格或滑动均可走。Z 撤销，R 重来。误切巷可点「续走」返回，成功移动、重来或刷新会清除该入口。
- 「环境动效」只控制持续装饰与待机，关闭还会迈步。系统设为减少动态效果时，角色和巷签直接到位。刷新从第一巷重开，纪录限同一标签页且须允许会话存储。
- 结算时可回看自己走过的路，定位绕路、拾取和踏铃。选较早一步，确认后可从该步重走。灯册能对照本人最省油和最少步两项成绩。切换故事或阅览路线不会产生通关纪录。
- 灯册、个人路线对照、回看重走和误切续走均为参考成品的附加体验，复测方法在操作单末节。作答者无需实现这些附加功能或提交自动化工具。
