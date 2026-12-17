# 阿里云上线指南 · 寻根江南

适用：阿里云 **ECS** / **轻量应用服务器**（推荐 2 核 2G 起，系统选 Ubuntu 22.04 或 Alibaba Cloud Linux 3）。

## 1. 买机器与放行端口

1. 控制台创建实例，地域选离用户近的（如华东 2 上海）
2. **安全组**入方向放行：
   - `22`（SSH，建议仅自己 IP）
   - `80`（HTTP）
   - `443`（HTTPS）
   - 调试期可临时放行 `8787`，上线后建议关掉，只走 80/443
3. 记下**公网 IP**

## 2. 登录服务器并安装 Docker

```bash
ssh root@你的公网IP

# Ubuntu
apt update && apt install -y git curl
curl -fsSL https://get.docker.com | sh
systemctl enable --now docker

# 若 docker compose 插件不可用：
apt install -y docker-compose-plugin
```

## 3. 上传代码

**方式 A：本机打包上传（Windows PowerShell）**

```powershell
cd D:\jiangnan-clan-migration
# 排除虚拟环境后打包
tar --exclude=.venv --exclude=__pycache__ --exclude=.git -cvf xungen.tgz .
scp xungen.tgz root@你的公网IP:/opt/
```

服务器上：

```bash
mkdir -p /opt/xungen && cd /opt
tar -xvf xungen.tgz -C /opt/xungen
cd /opt/xungen
cp .env.example .env
# 编辑 .env：APP_ENV=production，可选填 SH_LIB_API_KEY
nano .env
```

**方式 B：Git 仓库**（若已推送到 GitHub/Gitee）

```bash
cd /opt
git clone 你的仓库地址 xungen
cd xungen
cp .env.example .env && nano .env
```

## 4. 启动服务

```bash
cd /opt/xungen
docker compose up -d --build
docker compose ps
curl -s http://127.0.0.1:8787/api/health
```

浏览器先试：`http://公网IP:8787`

## 5. 域名 + HTTPS（正式站点）

1. 阿里云 **域名解析**：A 记录 `@` / `www` → 公网 IP  
2. 安装 Nginx + 证书（任选其一）

### 5.1 免费证书（推荐：阿里云 SSL 控制台申请 DV 证书）

1. 阿里云 → SSL 证书 → 免费证书 → 申请并下载 **Nginx** 版  
2. 上传到服务器，例如：
   - `/etc/nginx/certs/xungen.pem`
   - `/etc/nginx/certs/xungen.key`
3. 使用仓库内配置：

```bash
apt install -y nginx
cp /opt/xungen/deploy/nginx.aliyun.conf /etc/nginx/sites-available/xungen
# 编辑其中的 server_name 与证书路径
nano /etc/nginx/sites-available/xungen
ln -sf /etc/nginx/sites-available/xungen /etc/nginx/sites-enabled/xungen
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
```

### 5.2 也可用 certbot（国际域名常见）

```bash
apt install -y certbot python3-certbot-nginx
certbot --nginx -d your-domain.com -d www.your-domain.com
```

## 6. 安全组收敛

HTTPS 通了之后：

- 保留 `80` / `443`
- **删除** `8787` 公网放行（只让本机 Nginx 反代访问）
- SSH `22` 尽量限制来源 IP

## 7. 日常运维

```bash
cd /opt/xungen
docker compose logs -f --tail=100    # 看日志
docker compose restart               # 重启
docker compose pull && docker compose up -d --build   # 更新代码后重建

# 改 data/ 或 static/ 后一般只需：
docker compose restart
```

开机自启：Docker 已 `enable`，容器有 `restart: unless-stopped`，机器重启会自动起来。

## 8. 可选：不用 Docker，直接跑

```bash
cd /opt/xungen
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# 安装 systemd 服务
cp deploy/xungen.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now xungen
```

## 检查清单

- [ ] 安全组 80/443 已开
- [ ] `curl http://127.0.0.1:8787/api/health` 返回 ok
- [ ] 公网能打开首页，地图（高德）能出瓦片
- [ ] 域名 HTTPS 小锁正常
- [ ] 8787 不对公网开放

## 费用参考（大约）

- 轻量 2 核 2G：约几十元/月起  
- 域名：数十元/年  
- 免费 DV 证书：阿里云可申请  

有公网 IP 后，把 IP（或域名）发我，我可以按你的实际解析帮你改一版最终 Nginx 配置。
