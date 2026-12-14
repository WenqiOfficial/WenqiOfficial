星糖航线 · 回家版  /  静态网页

完整解压后，把 index.html 所在目录的内容放进静态站点根目录或任意子目录。无需安装依赖或执行构建。所有资源使用相对路径，保留文件名大小写和文件夹层级。

本地预览
直接打开 index.html 可试玩。要使用纪念票导出等完整功能，推荐通过 HTTP 打开。在本目录打开终端，安装了 Python 3 的电脑可运行
python -m http.server 8080 --bind 127.0.0.1
浏览器访问 http://127.0.0.1:8080/ 。停止时按 Ctrl+C。

回车启程，T 试飞，H 查看手册。浏览器按来源保存进度，换网址、端口或文件路径后可能读不到原存档。原单文件版可继续保留。

修改文件
index.html                 页面和加载界面
css/game.css               布局与横竖屏适配
js/assets.js               素材路径表
js/game.js                 五关谱面、飞行逻辑、画面与尾声时间点
assets/art/                206 张 WebP 图片
assets/audio/music.mp3     游戏内原有配乐，未经重新编码

直接替换同名素材即可。修改文件名时同步更新 js/assets.js。若要从中段选关，请确保站点支持 MP3 的 HTTP Range 请求。

原曲为 Mili《Unidentified Flavourful Object》。非官方同人作品，本包用于本地试玩与开发，不含音乐再发行授权。
