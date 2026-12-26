export default {
  apiActivity: {
    title: 'API 活动日志',
    active: '进行中：{count}',
    recent: '近期操作：{count}',
    clear: '清除已完成记录',
    privacy: '仅记录阶段和状态代码。刷新页面后不保留。',
    milliseconds: '毫秒',
    dispatchCount: '适配器调用次数：{count}',
    operations: {
      optimization: '优化提示词', messageOptimization: '优化消息',
      iteration: '迭代提示词', analysis: '分析提示词',
      iterationAnalysis: '分析迭代', resultAnalysis: '分析结果', compareAnalysis: '对比分析',
    },
    stages: {
      started: '开始操作', serviceDispatch: '已调用服务',
      providerDispatch: '已交给适配器', progress: '收到响应或进度',
      succeeded: '已收到结果', failed: '错误', cancelled: '已取消',
      unconfirmed: '操作结束但未确认结果',
    },
    errors: {
      configuration: '配置错误', authentication: '访问错误',
      rateLimit: '请求频率限制', connection: '连接错误',
      timeout: '等待超时', provider: 'API 错误',
      invalidResponse: '响应无效', unknown: '原因未确定',
    },
  },
} as const
