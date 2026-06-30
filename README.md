# Facebook 帖子图片下载脚本

适用场景：

- 你已经在 Chrome 里登录 Facebook
- 目标页面就是帖子 permalink 页面
- 想把帖子下面用户晒出的图片批量下载下来
- 文件名格式要尽量按 `用户名+机器型号`

脚本文件：

- [facebook_group_image_downloader.js](/facebook_group_image_downloader.js)
- [facebook_group_image_downloader_enhanced.js](/facebook_group_image_downloader_enhanced.js)

## 怎么用

1. 在 Chrome 打开这个帖子页面  
   `https://www.facebook.com/groups/falconlaserengraver/permalink/1387174796558060/`

2. 手动把页面里你想抓取的评论、回复、`See more`、`View more comments` 尽量点开  
   因为 Facebook 很多内容是懒加载的，不展开就抓不到。

3. 按 `F12` 打开开发者工具，切到 `Console`

4. 打开 [facebook_group_image_downloader.js](/facebook_group_image_downloader.js)，把里面全部代码复制到 Console 里运行

5. Chrome 会开始自动下载图片

## 命名规则

- 找到用户名和机器型号：`用户名+机器型号.jpg`
- 只找到用户名：`用户名.jpg`
- 机器型号目前按常见关键词识别，比如：
  - `Falcon 2`
  - `Falcon 2 Pro`
  - `Falcon A1`
  - `Falcon 10W`
  - `Falcon 20W`
  - `Falcon 22W`
  - `Falcon 40W`
  - `Creator 2`
  - `Maker`

## 说明

- 脚本会尽量使用当前图片地址，并尝试去掉一部分 Facebook 缩略图参数，但 Facebook 不保证每张都能直接拿到绝对原图。
- 如果某些图片下载失败，通常是：
  - 那张图其实还没完全加载出来
  - Facebook 对图片做了额外跳转
  - 评论没有展开完全
- 脚本运行后，识别到的结果会保存在：
  - `window.__fbGroupImageItems`

你可以在 Console 里执行下面这句查看结果：

```js
window.__fbGroupImageItems
```

## 增强版

增强版脚本：

- [facebook_group_image_downloader_enhanced.js](/facebook_group_image_downloader_enhanced.js)

增强版会额外做这些事：

- 自动点开更多评论、更多回复、`See more`
- 尝试点开图片查看器，抓更高分辨率的图片地址
- 额外下载一个 `facebook_group_images_manifest.csv`

增强版使用方法：

1. 在 Chrome 打开帖子 permalink 页面
2. 按 `F12` 打开开发者工具，切到 `Console`
3. 把 [facebook_group_image_downloader_enhanced.js](/facebook_group_image_downloader_enhanced.js) 的全部内容复制进去运行

输出结果：

- 图片会开始下载
- 还会额外下载一个 CSV 文件
- 运行结果也会保存在：
  - `window.__fbGroupImageItems`

CSV 字段包括：

- `userName`
- `machine`
- `fileName`
- `imageUrl`
- `commentText`

注意：

- Facebook 页面结构经常变化，所以“自动点开”与“查看器抓原图”并不是 100% 稳定
- 如果浏览器拦截了批量下载，需要在 Chrome 里允许这个站点的多文件下载
- 如果有些评论是折叠状态、或者图片需要手动点开一次，可能还是需要补跑一遍脚本
