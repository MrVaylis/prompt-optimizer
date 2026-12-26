export default {
  apiActivity: {
    title: 'API 活動記錄',
    active: '進行中：{count}',
    recent: '近期操作：{count}',
    clear: '清除已完成記錄',
    privacy: '僅記錄階段和狀態代碼。重新整理頁面後不保留。',
    milliseconds: '毫秒',
    dispatchCount: '配接器呼叫次數：{count}',
    operations: {
      optimization: '最佳化提示詞', messageOptimization: '最佳化訊息',
      iteration: '迭代提示詞', analysis: '分析提示詞',
      iterationAnalysis: '分析迭代', resultAnalysis: '分析結果', compareAnalysis: '比較分析',
    },
    stages: {
      started: '開始操作', serviceDispatch: '已呼叫服務',
      providerDispatch: '已交給配接器', progress: '收到回應或進度',
      succeeded: '已收到結果', failed: '錯誤', cancelled: '已取消',
      unconfirmed: '操作結束但未確認結果',
    },
    errors: {
      configuration: '設定錯誤', authentication: '存取錯誤',
      rateLimit: '請求頻率限制', connection: '連線錯誤',
      timeout: '等待逾時', provider: 'API 錯誤',
      invalidResponse: '回應無效', unknown: '原因未確定',
    },
  },
} as const
