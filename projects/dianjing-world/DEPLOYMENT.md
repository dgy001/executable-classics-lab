# 典境 · 阿里云部署说明

## 当前公开入口

- 主页：`https://your-server.example.com/dianjing-live/`
- 运行典籍：`https://your-server.example.com/dianjing-live/compiler/`
- 当前发布：`/opt/dianjing-next/releases/20260909-204009`
- 稳定入口：`/opt/dianjing-next/current`

2026-09-09 更新：只上线用户认可的三境入口卡片，以及图片减重、停止持续背景动画和避免重复重绘的优化。其余页面、API、皮影成品与运行典籍未改。主站类型检查、生产构建、12 个上传文件哈希及 11 项公网响应校验通过；原有 15,486 个文件保留，运行典籍进程未重启。回退版本为 `20260903-131354`。详细记录见 `output/realm-portals-deploy-20260909/README.md`。

主页、活画境、皮影境、运行典籍、历史生成物和生成接口现在都由阿里云 ECS 本机承载。公网 Nginx 直接连接云端 `127.0.0.1:8799` 与 `127.0.0.1:4173`，不再经过开发者 Mac 的 SSH 反向隧道。

## 服务结构

1. `dianjing-next-scene.service`：主页、活画境、皮影境、上海图书馆数据与主生成 API，监听云端 `127.0.0.1:8799`。
2. `dianjing-next-compiler.service`：运行典籍生成、存档与播放器，监听云端 `127.0.0.1:4173`。
3. Nginx：只公开 `/dianjing-live/`，把 API 和页面转发给上述两项服务；皮影静态成品从当前发布目录直接读取，避免兼容路由循环。
4. 文字与生图请求：两项云端服务直接访问 `https://hisky.synology.me:18317/v1`。密钥仅保存在服务器 `/etc/dianjing-next.env`，权限为 `600`，不会进入网页或构建产物。

## 关机影响

- 开发者自己的 Mac 可以关机：公网网页、历史成品、文字生成和图片生成不受影响。
- 提供远程 CLI Proxy 登录态的那台 Mac 仍须在线，只有“新生成”依赖它；若它离线，阿里云已有网页和已有成品仍可打开，但新文字和新图片无法返回。
- 本机 `com.dianjing.live-reverse-tunnel` 已卸载，阿里云的 `18799`、`14173` 隧道端口已关闭；这是当前部署确实脱离开发者 Mac 的验收条件。

## 必须保持

- 阿里云上的 `dianjing-next-scene`、`dianjing-next-compiler`、`nginx` 保持 `active`。
- 远程 CLI Proxy 的地址、登录态和 API Key 保持有效。
- 保留 `/opt/dianjing-next/current/apps/scene/.cache`、`public/generated*`、`apps/compiler/output` 与 `apps/compiler/public/generated`。
- 新发布先上传到新的时间戳目录，验证后再原子切换 `current`，不要直接覆盖运行中的入口。

## 必须避免

- 不要把 `8799`、`4173` 或 API Key 直接暴露公网。
- 不要把密钥写进代码、前端环境变量、构建产物、截图或仓库。
- 不要恢复 Nginx 中指向 `18799`、`14173` 的旧上游，否则公网会再次依赖开发者 Mac。
- 不要清理生成缓存或历史发布；它们承担快速复用与回退。
- 不要为部署改写三条内容工作流。云端只更换运行位置和上游地址。

## 演示前检查

在服务器上确认：

```bash
systemctl is-active dianjing-next-scene dianjing-next-compiler nginx
curl -I http://127.0.0.1:8799/dianjing-live/
curl -I http://127.0.0.1:4173/dianjing-live/compiler/
```

在任意外部机器确认：

```bash
curl -k -I https://your-server.example.com/dianjing-live/
curl -k -I https://your-server.example.com/dianjing-live/compiler/
```

## 回退

Nginx 原配置和 systemd 原单元均以带时间戳的 `.bak`／`.backup-*` 文件保留。发布回退时只需把 `current` 指回确认可运行的历史发布、恢复对应单元并重启两项服务；不要删除当前发布。
