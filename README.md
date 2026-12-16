# 风车小岛 · Clover Cove

用 Three.js 搭建的互动微缩岛屿。下载仓库并解压，双击 `index.html` 即可离线游玩。网页已包含模型、材质、音效和 Three.js，无需安装依赖。

![橘猫跑到门前，信件落在小路上，彩色小鱼跃出海面](previews/interaction.png)

## 在岛上探索

- 拖动旋转视角，滚轮或双指缩放。放大后可用鼠标右键拖动平移，点击「重置视角」回到全景。
- 点房门开关门，点风车让叶片加速。点果树让苹果掉落。
- 点房子左侧、果树和浅绿色小树之间的深绿草丛。等橘猫跑到小路上，再摸摸它。
- 转到岛的背面，点栅栏外的蜂箱，看蜜蜂飞出又回巢。风车旁的木堆盖着打过补丁的亚麻布。
- 点邮筒让信封掉落，点地上的信封把它收起来。
- 点海面看小鱼跃出水面，点鸭子看它们拍翅，点小船让它随波摇晃。
- 点草丛、花朵和蘑菇，听听草叶的沙沙声。右上角可以静音和暂停。

[小岛全景](previews/island.png) · [背面全景](previews/rear.png) · [木堆近景](previews/logs.png) · [小船近景](previews/boat.png) · [沙滩近景](previews/beach.png)

## 后窗台的密码盒

点[后窗台右侧的小木盒](previews/windowsill.png)，镜头会拉近。鸭子、五角星和树三个雕刻符号下方各有一个独立滚轮。

- 初始显示 `- - -`。把鼠标移到对应格子上滚动滚轮，或上下拖动、滑动，数字会在 1–9 之间循环。
- 点盒子外的空白处或按 Esc 返回原视角。再次打开时会保留这次游玩中选好的数字，刷新后重置。
- 当前版本支持调数，尚未设置正确密码或开盒剧情。

![密码盒特写](previews/lock.png)

[门口的猫食盆](previews/bowl.png)

## 修改与构建

场景、模型和交互逻辑位于 `src/island.js`，页面与控件位于 `src/page.html`。修改后在仓库根目录运行以下命令，重新生成 `index.html`。

```sh
node src/build.cjs
```

构建仅使用 Node.js 内置模块。随附的 Three.js r170 位于 `src/build/three.module.min.js`，其 MIT 许可见 [src/LICENSE](src/LICENSE)。
