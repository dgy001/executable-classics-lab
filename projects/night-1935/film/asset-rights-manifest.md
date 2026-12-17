# 素材与授权清单

访问日期由构建阶段统一写入最终 `source-manifest.json`。本表只规定微电影的使用方式；它不替代主办方或权利方的授权确认。

## 官方馆藏素材

| ID | 类型 | 内容 | 官方地址 | 计划用途 | 成片处置 |
|---|---|---|---|---|---|
| OFF-01 | 事件/海报图 | 《风云儿女》首映事件与海报 | `https://img.library.sh.cn/whzk/img/31ls7llk6c86jepj.jpg` | 镜头02、09；片尾来源 | 可按比赛用途保存本地副本；保留来源与完整画面 |
| OFF-02 | 建筑图 | 金城大戏院/黄浦剧场建筑资料图 | `https://img.library.sh.cn/shmemory/architecture/img/6wbbki2xckrrtio5.jpg` | 镜头06、16 | 可按比赛用途保存本地副本；不得标成 AIGC 生成 |
| OFF-03 | 电影记录 | 《风云儿女》电影 URI | `http://data.library.sh.cn/dy/resource/movie/futcughzte0332ie` | 片名、年份、类型、人物关系 | 数据引用；片尾列 URI |
| OFF-04 | 影片片段 | 王人美饰阿凤 | `https://img.library.sh.cn/dy/video/mv2ctivyawltih5l/movie.m3u8` | 镜头11，可选 3–4 秒 | **待确认嵌入授权**；未确认则只在网站用户主动播放，成片用剧照替代 |
| OFF-05 | 影片片段 | 袁牧之饰辛白华 | `https://img.library.sh.cn/dy/video/okqyp245tnummrlo/movie.m3u8` | 镜头11，可选 3–4 秒 | 同上 |
| OFF-06 | 影片片段 | 谈瑛饰史夫人 | `https://img.library.sh.cn/dy/video/q57vzl3e186fdwun/movie.m3u8` | 备选 | 同上 |
| OFF-07 | 影片片段 | 陆露明饰徐家珍 | `https://img.library.sh.cn/dy/video/q5odw4s2y7brt01k/movie.m3u8` | 备选 | 同上 |
| OFF-08 | 音乐 | 《义勇军进行曲》 | `https://img.library.sh.cn/dy/audio/6q34hfow6ddeokg2/audio.m3u8` | 镜头13–14，条件性短引 | **待确认嵌入授权**；未确认则不写入 MP4，只用自制声景并显示馆藏音频说明 |
| OFF-09 | 音乐 | 《铁蹄下的歌女》 | `https://img.library.sh.cn/dy/audio/2pngblnhj8epof8k/audio.m3u8` | 网站扩展内容，不进入主片 | 默认不嵌入成片 |
| OFF-10 | 剧照 | 袁牧之/谈瑛，1935-06-15 | `https://img.library.sh.cn/dy/img/ge1632lmlcc4e713.jpg` | 镜头11 | 官方史料角标，保留说明 |
| OFF-11 | 剧照 | 陆露明/王人美，1935-03-15 | `https://img.library.sh.cn/dy/img/l4sscvasf28lzuoq.jpg` | 镜头11 | 官方史料角标，保留说明 |
| OFF-12 | 剧照 | 王人美，1935-06-01 | `https://img.library.sh.cn/dy/img/clbehb6d4l7rfavl.jpg` | 镜头11 | 官方史料角标，保留说明 |
| OFF-13 | 剧照 | 袁牧之/王人美，1935-06-15 | `https://img.library.sh.cn/dy/img/2onsbxurswrejtd2.jpg` | 镜头11 | 官方史料角标，保留说明 |
| OFF-14 | 戏单数据 | 897 张后世戏单汇总 | 上海图书馆开放数据接口 `/webapi/xd/list` 与 `/webapi/xd/detail` | 镜头19 数据纸片与年份轴 | 只显示聚合值；明确 1930–1949 为 0 |

## AIGC 素材

| ID | 内容 | 来源记录 | 权利核验 | 画面标识 |
|---|---|---|---|---|
| GEN-01 | 报纸城市与虚构观众 | `aigc-prompts.md` P01 | 核验生成平台参赛与公开展示条款 | `AIGC情境重构｜虚构观众视角` |
| GEN-02 | 折纸戏院背景 | P02 | 同上 | `AIGC情境重构` |
| GEN-03 | 空白售票窗 | P03 | 同上 | `AIGC情境重构` + `缺失数据` |
| GEN-04 | 放映空间 | P04 | 同上 | `AIGC情境重构` |
| GEN-05 | 歌声与灯泡 | P05 | 同上 | `AIGC情境重构` |
| GEN-06 | 证据抽屉 | P06 | 同上 | `AIGC情境重构` |
| GEN-07 | 戏单余响纸片森林 | P07 | 同上 | `AIGC情境重构` + `官方数据汇总` |

## 自制素材

| ID | 类型 | 制作方式 | 要求 |
|---|---|---|---|
| OWN-01 | 旁白 | 团队成员真人录制或有商用/参赛权的合成声音 | 不模仿历史人物；保留生成/录制信息 |
| OWN-02 | 声景 | 自录放映机、纸张、抽屉、脚步，或使用明确 CC0/商用授权素材 | 保存原始文件、许可页与下载日期 |
| OWN-03 | 配乐 | 原创极简氛围音乐 | 不改编或仿写《义勇军进行曲》旋律 |
| OWN-04 | 标题与信息排版 | 后期制作 | 字体须允许嵌入视频与参赛展示 |
| OWN-05 | 数据可视化 | 由 `playbill-echo.json` 驱动生成 | 不以视觉近似替代 897 等准确值 |

## 授权决策树

1. 官方图像：按比赛数据使用要求保存本地副本，成片中显示来源。
2. 馆藏 HLS 音视频：网页可采用用户主动播放；**写入 MP4 前单独确认二次剪辑与公开传播权限**。
3. 若 HLS 嵌入权限未得到明确答复：成片不得下载、转码或录屏使用；对应镜头改用官方剧照、静音图像、自制声景和文字说明。
4. 所有第三方字体、音效、配乐：将许可文本或网页快照随创作说明归档。
5. 最终提交前由两名团队成员分别完成一次素材清单复核。

## 片尾来源最小集合

片尾至少显示：

- 上海图书馆开放数据：上海年华·影院、电影、音乐、剧照与戏单
- 《风云儿女》电影 URI
- 金城大戏院/黄浦剧场建筑资料
- AIGC 模型与版本
- 旁白、声音、剪辑与人工复核
- 作品网站中的完整 `source-manifest.json` 地址
