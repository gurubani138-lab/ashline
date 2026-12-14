# 灰烬防线 · ASHLINE

一款运行在浏览器里的单人第一人称生存射击游戏。

![第七隔离区](./keyart.png)

## 目标

在第七隔离区守住三波变异体，击败重装暴君后进入蓝色信标区域撤离。靠近绿色补给箱可以恢复生命，橙色补给箱会补充弹药。

## 电脑操作

| 操作 | 按键 |
| --- | --- |
| 移动 / 疾跑 / 跳跃 | WASD / Shift / 空格 |
| 转动视角 | 移动鼠标。浏览器未锁定鼠标时可拖动或使用方向键 |
| 射击 / 瞄准 | 鼠标左键 / 右键 |
| 切换武器 / 装填 | 1、2 或滚轮 / R |
| 震荡脉冲 | Q |
| 暂停 | Esc 或 P |

触摸屏可用虚拟摇杆和屏幕按钮，建议横屏操作。游戏设置与最高成绩保存在当前浏览器本地。

## 运行与部署

这是静态项目，入口为根目录的 `index.html`。不需要安装 npm 依赖、运行构建命令或配置数据库。默认使用 WebGL，浏览器无法启用 WebGL 时会尝试兼容模式。

在 GitHub 仓库的 **Settings → Pages** 中选择 **Deploy from a branch**，指定包含本项目的分支及 **/(root)**，保存后等待部署完成。在 Pages 设置中点 **Visit site** 进入游戏。后续将修改提交到同一发布分支即可更新。

本地开发可在项目根目录运行 `python -m http.server 8000 --bind 127.0.0.1`，然后访问 `http://127.0.0.1:8000/`。

## 主要文件

- `index.html`、`ui.css`、`menu.js`、`wordmark.js` 负责界面和主菜单。
- `game.js`、`run.js` 负责输入、游戏循环和战斗规则。
- `world.js`、`render.js`、`compat.js` 负责场景与两种渲染方式。
- `creatures.js`、`viewmodel.js`、`hud.js`、`audio.js` 负责角色动画、第一人称模型、战斗界面和声音。

## 第三方组件

Three.js、Barlow Condensed 与 Noto 字形的授权说明分别见 [Three-LICENSE.txt](./Three-LICENSE.txt)、[Barlow-OFL.txt](./Barlow-OFL.txt) 和 [Noto-LICENSE.txt](./Noto-LICENSE.txt)。
