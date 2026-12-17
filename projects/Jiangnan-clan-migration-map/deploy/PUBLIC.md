# 外网访问说明（本机开站）

家宽一般不能直接暴露端口，用 **bore** 穿透（**没有** loca.lt 那种输 IP 验证页）。

## 一键外网

双击：

```
D:\jiangnan-clan-migration\start-public.bat
```

窗口里会出现：

```text
listening at bore.pub:xxxxx
```

外网地址就是：

```text
http://bore.pub:xxxxx
```

发给任何人即可打开，无需再输 IP。

## 当前示例

若隧道仍在运行：

**http://bore.pub:1458**

## 注意

- 不要关黑窗口  
- 每次重启端口号可能变  
- 需要 HTTPS / 固定域名时，再上阿里云更合适  
