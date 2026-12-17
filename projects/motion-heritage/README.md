# 身段库 · Motion Heritage MVP

一个不需要 API 和独立 GPU 的本地动作提取 MVP：上传戏曲、舞蹈或民俗视频，在浏览器内逐帧运行 MoveNet Thunder，生成可同步回放和下载的 2D 骨骼动作。

## 运行

```bash
npm install
npm run dev
```

打开终端显示的本地地址，选择内置试片，或上传 MP4、MOV、WebM 视频，点击“用本地模型提取”。

## 当前闭环

- 内置 4 条开放许可试片，可按地区、类型、年份筛选
- 原视频和模型推理都在本机浏览器内完成
- MoveNet SinglePose Thunder INT8 提取 COCO 17 个主要骨点
- ONNX Runtime Web + WebAssembly CPU，不依赖独立 GPU
- 逐帧人物裁切跟踪，丢失时自动回退整帧重识别
- 5 / 8 / 12 FPS 可选采样，三档时间防抖
- 原视频骨架叠加、独立骨架和时间轴同步回放
- 导出带时间戳、置信度、画面归一化坐标的 `.movenet.motion.json`

## 边界

这个版本优先验证单人 2D 主骨点的连续性，不会伪造不可靠的单目深度。它不包含手指、水袖、道具和真实 3D 骨架；多人、大遮挡和大幅转身仍会降低准确率。

模型来源与许可见 [`public/models/movenet-thunder/README.md`](public/models/movenet-thunder/README.md)；内置试片来源见 [`public/demo/ATTRIBUTION.md`](public/demo/ATTRIBUTION.md)。
