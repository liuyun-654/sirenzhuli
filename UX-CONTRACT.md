# 交互规范

业务依据：PRODUCT.md 和本次用户需求；隐私、权限、算法限制、数据生命周期以 PRODUCT.md 为准。

## Canonical UI Map

| Capability     | Canonical owner              | Source of truth | Allowed variants | Verification     |
| -------------- | ---------------------------- | --------------- | ---------------- | ---------------- |
| Select/Listbox | Field + native select        | DESIGN.md       | native OS popup  | browser keyboard |
| Date           | Field + native input         | DESIGN.md       | native date/time | browser          |
| Form           | Field + Modal                | this file       | create/edit      | browser CRUD     |
| Scrollbar      | src/styles.css               | DESIGN.md       | global           | browser          |
| Toast          | App status live region       | this file       | success/error    | browser          |
| CRUD           | App commit and entry dialogs | PRODUCT.md      | local/demo       | tests + browser  |

表单共享有标签字段与行内错误；noValidate；保存成功关闭弹窗并回到原列表，取消不保存。弹窗原生 dialog.showModal 提供 focus trap/inert/Escape；关闭后恢复焦点；有修改取消需二次确认。删除通过命名对象确认。数据写入成功才更新视图；失败保留原记录和输入。密钥默认遮蔽，可显示，仅内存；上传有取消、30秒超时、失败重试。照片推理不自动记账。列表显示最近记录并提供加载更多。数据敏感，不将搜索或记录放入 URL。

语言 zh-CN，日期按设备本地日历处理，数字 zh-CN。各页自然滚动，底部导航不遮挡内容。演示提醒仅页面弹窗；个人 Android 提醒必须取得系统权限且成功排程才保存；Web 提醒只在页面运行时触发，不承诺关闭浏览器后提醒。

离线可记录，演示与个人分区；存储损坏显示恢复错误而不静默覆盖。每次写入校验修订号，其他窗口修改后要求刷新避免覆盖。清空、导出有确认，导出提醒文件包含隐私。全局 toast 不替代错误说明。
