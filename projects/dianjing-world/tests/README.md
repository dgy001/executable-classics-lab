皮影播放器回归测试

在 dianjing-world 目录运行：

```sh
npm ci
npx playwright install webkit
npm run test:shadow
```

测试会访问已部署的《坎井之蛙》，覆盖 WebKit 桌面、WebKit 手机尺寸和本机 Chrome。Chrome 场景需要本机安装 Google Chrome。

检查包括六幕跳转、台词时机、人物朝向与距离、返回现场的位置、水面落点、关节转动范围、点击人物后的姿势恢复、天气效果、手机布局、音效开关、片尾重播、返回三境，以及开场和自动播放。测试同时记录浏览器错误和 POST 请求，确认播放已有作品不会触发重新生成。

截图与浏览器记录写入 `SHADOW_TEST_OUTPUT` 指定的目录。默认输出在项目外的 `output/playwright/shadow-player-tests`。

可通过 `SHADOW_TEST_PROFILES=webkit-mobile` 筛选井蛙测试的手机尺寸，通过 `SHADOW_TEST_URL` 指定同一作品的其他部署网址。

修复前验收可使用 `SHADOW_TEST_LOCAL=1` 注入本地播放器，配合 `SHADOW_TEST_REPAIR=scripts/repair-shadow-frog-staging.mjs` 预览该作品的站位迁移；线上验收不设置这两个变量。

另有旧版人形角色回归测试，逐幕检查《南辕北辙》和《鸿门宴》的头部留白、画面朝向、场景加载与播放暂停。
