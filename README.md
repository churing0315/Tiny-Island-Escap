# 风车小岛 · Clover Cove

用 Three.js 搭建的互动微缩岛屿。下载仓库并解压，双击 `index.html` 即可离线游玩。网页已包含模型、材质、音效和 Three.js，无需安装依赖。

![橘猫跑到门前，信件落在小路上，彩色小鱼跃出海面](previews/interaction.png)

## 在岛上探索

- 拖动旋转视角，滚轮或双指缩放。放大后可用鼠标右键拖动平移，按 `Home` 或点击宽屏右下角的「重置视角」回到全景。
- 在岛的正面和背面寻找道具。点按拾取，拖到对应的物体上使用。六格道具栏装满后可以左右翻页。
- 在木堆旁揭开盖布，用锯子制作一对船桨。修复风车，按报纸上的配方磨制猫粮。
- 把猫粮倒进食盆，再点屋旁的草丛唤出橘猫。点等待中的船长可以重看提示。
- 装好双桨，等船长照看完小猫并登船后，点击小船离岛。
- 右上角可静音，按 `P` 暂停或继续。进度只保留在当前页面，刷新会重新开始。

[小岛全景](previews/island.png) · [背面全景](previews/rear.png) · [木堆近景](previews/logs.png) · [小船近景](previews/boat.png) · [沙滩近景](previews/beach.png)

## 后窗台的密码盒

点[后窗台右侧的小木盒](previews/windowsill.png)，镜头会拉近。鸭子、五角星和树三个雕刻符号下方各有一个独立滚轮。

- 初始显示 `- - -`。把鼠标移到对应格子上滚动滚轮，或上下拖动、滑动，数字会在 1–9 之间循环。
- 点盒子外的空白处或按 Esc 返回原视角。再次打开时会保留这次游玩中选好的数字，刷新后重置。
- 根据岛上的线索调对密码，点取暗格里的钥匙，再把钥匙拖到红屋门锁上。

![密码盒特写](previews/lock.png)

[门口的猫食盆](previews/bowl.png)

## 开发调试

下载后打开 [开发版](dev/风车小岛.html)，按 `F2` 查看状态、切换镜头或复制诊断信息，按 `H` 切换点击热区。详见[调试与测试说明](调试与测试.md)。

## 修改与构建

游戏源码位于 `src/`，场景入口为 `src/island.js`，页面与控件位于 `src/page.html`，音效文件位于 `src/audio/`。修改后在仓库根目录运行以下命令，重新生成正式版 `index.html` 和开发版 `dev/风车小岛.html`。

```sh
node src/build.cjs
node src/build.cjs --dev
```

构建仅使用 Node.js 内置模块。随附的 Three.js r170 位于 `src/build/three.module.min.js`，其 MIT 许可见 [src/LICENSE](src/LICENSE)。