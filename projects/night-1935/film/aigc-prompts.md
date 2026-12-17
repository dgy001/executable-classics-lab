# AIGC 提示词概要

本文件记录可复现的创作方向。正式生成后，应在每条提示词下补充平台、模型、版本、日期、随机种子、长宽比、生成次数与入选编号。

## 全局视觉母提示

### 中文

> 1930年代上海的“纸上剧场”艺术装置，二维民国报刊与馆藏纸张悬浮在三维黑匣子舞台中，折纸建筑、暗红天鹅绒幕布、暖色钨丝灯、炭黑与旧纸色，低饱和，高对比电影光，明显的纸张接缝和分层景深，克制、庄重、诗意，非写实纪录照片，不生成可识别历史人物面孔，16:9，适合缓慢镜头运动，画面右上角预留证据角标区域

### English

> an artistic “paper theater” installation inspired by 1930s Shanghai, flat Republican-era Chinese newspaper textures and archival paper sheets suspended inside a three-dimensional black-box stage, folded-paper architecture, dark oxblood velvet curtains, warm tungsten bulbs, charcoal black and aged-paper palette, restrained cinematic lighting, visible paper seams and layered depth, solemn and poetic, intentionally not a photorealistic documentary photograph, no recognizable historical figure faces, 16:9, composed for slow camera movement, clean upper-right safe area for evidence label

## 负面提示词

> photorealistic historical photograph, identifiable celebrity or historical figure face, modern cars, neon cyberpunk skyline, skyscrapers, modern road markings, modern clothing logos, glossy game UI, generic dashboard, national flag spectacle, military parade, crowd chanting, invented Chinese text, fake ticket price, fake newspaper headline, fake historical dialogue, excessive sepia, film-burn transition, watermark, illegible typography, extra fingers, distorted faces

## 场景提示词

### P01｜虚构观众进入报纸城市

> 一名无姓名、无清晰面孔的纸偶观众背影，走在由折叠旧报纸形成的上海街道上，街道沿纸张折痕立起，远方只有克制的电车线和低层建筑剪影，暗红幕布像城市入口，暖色路灯，2D纸纹与3D舞台融合，明确是艺术化情境重构，非真实档案照片

生成记录：

- 平台/模型：
- 版本：
- 日期：
- Seed：
- 生成次数：
- 入选编号：
- 人工修改：

### P02｜戏院外观的纸上重构

> 黑匣子舞台中央出现一座由灰黑卡纸折叠而成的1930年代城市戏院立面，门楣留空以便后期放置准确文字，前景是一张保持平面的官方建筑照片占位框，背景建筑仅作低细节抽象轮廓，灯泡暖黄，暗红幕布，细微灰尘，三层景深

约束：模型不得生成“金城大戏院”字样，准确名称由后期排版添加。

### P03｜空白售票窗

> 近景，旧木质售票窗与一张完全空白的票价栏，格子清晰，没有任何数字，没有货币符号，窗口后无人物面孔，旧纸与木纹，单束暖色光，严肃、安静、留白具有叙事意义，艺术装置摄影风格

约束：所有中文、票价和“官方数据未见记录”印章由后期制作。

### P04｜电影进入光里

> 三维放映机光束穿过悬浮的二维胶片框，胶片框内部全部留作后期嵌入官方剧照，周围人物名牌留白，黑色舞台、暗红布面、暖白银幕，纸张边缘清晰，缓慢漂浮的尘埃，克制的历史展陈美学

约束：不生成人物脸，不生成影片画面；官方素材由后期嵌入。

### P05｜歌声的可视化

> 一条极细的金色声波从二维白色银幕边缘进入三维空间，依次点亮数排钨丝灯泡，旧纸碎屑只发生细微振动，远处观众为静止的无脸剪影，暗红与炭黑空间，庄重、克制、没有群众狂欢，没有旗帜，没有军事视觉

### P06｜证据抽屉

> 博物馆式深色木质证据台，五个抽屉分别留出海报、建筑、电影、音乐、人物的二维标签位置，第六个抽屉打开但为空，纸张纤维与金属标签框细节，聚光灯，高级展陈艺术，正面构图

约束：标签文字全部后期添加。

### P07｜897 张后世戏单余响

> 数百张细长的半透明纸片从黑色剧场后方缓慢升起，形成稀疏而有呼吸感的纸张森林，近处纸片较清晰、远处逐渐消失，暗红幕布与暖色边缘光，舞台中央留出横向年份轴区域，艺术数据雕塑，禁止密集信息图表和仪表盘

约束：纸片数量可视觉近似；准确数字 897 和年份分布必须由数据驱动后期图层呈现。

## 关键帧到镜头的运动提示

- 镜头移动以 4–12 秒的缓慢推、拉、横移为主，不使用快速环绕。
- 2.5D 分层视差：前景 1.0×、中景 0.55×、背景 0.2×。
- 纸张保持刚性或只有轻微弯曲，避免布料般抖动。
- 灯泡按空间顺序点亮，亮度过渡不少于 12 帧。
- 人物纸偶每一步不少于 16 帧，保持剪影，不转向镜头。

## 后期文字原则

- 所有日期、人名、片名、地址、数据值均禁止让生成模型绘制，统一后期排版。
- “AIGC情境重构｜虚构观众视角”必须在整个相关镜头持续显示，不仅在片头声明。
- 官方图像进入 AIGC 场景时，仍保留细框和来源编号，避免被误认成生成内容。
- 每次生成记录原始提示词；若提示词迭代，保留旧版并编号，不覆盖。
