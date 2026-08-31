---
version: alpha
colors:
  background: "#f2f2f7"
  surface: "#ffffff"
  text: "#1c1c1e"
  secondary: "#636366"
  pink: "#c9234d"
  blue: "#0066cc"
  green: "#247b40"
  orange: "#ad5700"
typography:
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif'
  data:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
rounded:
  card: "24px"
  control: "12px"
spacing:
  unit: "8px"
components:
  Card:
    background: "#ffffff"
    borderRadius: "24px"
---

## Overview

悦己，面向中文用户的本地健康记录 App 与课堂浏览器预览。用户明确要求参考 Apple 健康/健身 UI：分组卡片、活动圆环、圆润大数字、底部导航。不是 Apple 产品，不使用其标识或专有资源。

## Colors

浅灰画布和白色卡片；粉色运动、橙色饮食、蓝色提醒。圆环为表达性亮色，文本使用高对比深色。默认只提供浅色主题。

## Typography

系统字体，不请求远程字体；正文 15px，行高 1.6，标题 32px，数据 40–56px，数字使用 tabular-nums。

## Layout

手机自然文档滚动与底部五项导航；电脑侧栏和双列卡片；演示工具可切换 390px 手机视图。8px 间距节奏，卡片内边距 24px。

## Elevation & Depth

卡片无重阴影，弹窗有轻投影。签名元素为三色活动同心圆，与运动、步行、时间的实际数据对应。

## Shapes

卡片 24px，输入/按钮 12px。圆环不装饰无关页面。

## Components

运行时唯一 token 源为 src/styles.css 的 :root；本文件列出语义映射，全部页面复用。共享 Card、Field、Modal、Empty、toast；原生 select/date/time 弹出层接受设备外观。

## Do's and Don'ts

不冒充测量结果，不把热量估算做成诊断；演示模式始终有标识；不使用外链照片、字体、分析脚本。所有触摸目标至少 44px，支持 reduced-motion 和键盘焦点。
