<p align="center">
  <a href="../README.md">🇷🇺 Русский</a> ·
  <a href="README.en.md">🇬🇧 English</a> ·
  <b>🇨🇳 简体中文</b> ·
  <a href="README.ja.md">🇯🇵 日本語</a> ·
  <a href="README.ko.md">🇰🇷 한국어</a>
</p>

# 阿特拉斯 (Atlas) — Silver Palace 交互地图与游戏覆盖层

**阿特拉斯 (Atlas)** 是面向《Silver Palace / 白银之城》的非官方银城交互地图与轻量级 Windows (x64) 游戏覆盖层，支持 40 Hz 实时小地图雷达定位、自动收集识别、建筑与下水道分层地图以及 **5 种界面语言**。

<p align="center">
  <a href="https://github.com/mozrg/SP/releases/latest/download/Atlas-Setup.exe"><strong>⬇ 下载 Windows 安装程序 (v1.0.4 · EXE)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/mozrg/SP/releases/latest/download/Silvernia-Windows-x64.zip">📦 便携版 ZIP</a>
  &nbsp;·&nbsp;
  <a href="https://sp-eight-alpha.vercel.app/">🌐 打开网页版地图</a>
</p>

协作开发工具：
1. Gemini Neon
2. GPT Astra 6.3

![阿特拉斯地图预览](preview.jpg)

## 核心功能

- **1,492 个标点、23 个分类。** 覆盖宝箱、遗失包裹、城市谜题、污染区域清剿、危险人物、偶发委托、危机事件、集体梦魇、热气球、文献、录音唱片、邮筒、认知锚点、突破素材、商店与街头逸闻。
- **40 Hz 实时雷达（街道、室内与下水道）。** 后台实时追踪玩家位置与朝向，支持 6144×4096 完整城市地图、11 座多层建筑及 4 个地下下水道区域。
- **自动收集标记。** 自动识别宝箱（支持同一密室连续开启）、包裹、气球、开锁挑战、谜题、街区清剿、唱片和全屏信件，即使游戏卡顿导致奖励延迟弹出也能准确记录。
- **游戏内全局快捷键与「免 Alt」模式。**
  - `F8` — **一键标记玩家脚下最近的未收集标点**（无需按住 `Alt`，与游戏默认按键零冲突）。
  - `+` / `−` — 在游戏内直接缩放地图。
  - `Alt` — 按住即可在游戏画面上拖动地图或点击按钮。
  - `Ctrl + Shift + M` — 显示或隐藏覆盖层窗口。
  - 可在「快捷键」界面自由改键并单独开关「免 Alt」。
- **12 个街区与单区清图模式。** 高亮街区边界、查看区域完成度，并支持仅显示当前街区标点。
- **Windows 安装程序与多语言支持。** 安装程序 (`Atlas-Setup.exe`) 可直接选择语言，也可在应用「设置」中随时切换（Русский / English / 简体中文 / 日本語 / 한국어），更新时自动保留全部进度与收藏。

## 安装方式 (Windows 10 / 11 x64)

1. 下载 **[Atlas-Setup.exe](https://github.com/mozrg/SP/releases/latest/download/Atlas-Setup.exe)**。
2. 运行安装程序，选择语言与安装路径即可自动创建快捷方式并开启签名自动更新。
3. 也可下载便携版 **[Silvernia-Windows-x64.zip](https://github.com/mozrg/SP/releases/latest/download/Silvernia-Windows-x64.zip)** 解压后运行 `Silvernia.exe`。

## 界面预览

| 12 个街区总览 | 单区筛选与详情 |
| --- | --- |
| ![街区总览](preview-districts.jpg) | ![菲利克斯街区卡片](preview-district.jpg) |

| 室内楼层与地下下水道 | 版本下载窗口 |
| --- | --- |
| ![中央环区下水道平面图](preview-floors.jpg) | ![阿特拉斯 v1.0.3 下载](preview-downloads.jpg) |

| Windows 多语言安装程序 | 移动端布局 |
| :---: | :---: |
| <img src="preview-installer.jpg" alt="Windows 安装程序" width="460" /> | <img src="preview-mobile.jpg" alt="移动端视图" width="230" /> |

## 免责声明

本项目为非官方粉丝工具。**Silver Palace** 及游戏内地图、图标等素材版权归 **Elementa Games** 与 **Silver Studio** 所有。
