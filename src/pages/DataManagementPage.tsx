import { useState, useRef, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import PageWrapper from '@/components/PageWrapper'
import { useAppStore } from '@/store/useAppStore'
import type { ExportData, ImportMode, ValidationResult, ImportResult, ExportStats } from '@/types'
import { DATA_FORMAT_VERSION } from '@/types'
import type { LucideIcon } from 'lucide-react'
import {
  Download,
  Upload,
  Database,
  FileJson,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Info,
  Merge,
  RotateCcw,
  Trash2,
  FileArchive,
  Truck,
  Package,
  BookOpen,
  CreditCard,
  HardDrive,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
} from 'lucide-react'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
}

function formatDate(ts: number): string {
  try {
    const d = new Date(ts)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
  } catch {
    return '未知时间'
  }
}

interface StatCardProps {
  icon: LucideIcon
  label: string
  value: number | string
  color: string
  rotate: number
}

function StatCard({ icon: Icon, label, value, color, rotate }: StatCardProps) {
  return (
    <motion.div
      className={`${color} sticker-border p-4 md:p-5`}
      style={{ transform: `rotate(${rotate}deg)` }}
      whileHover={{ rotate: 0, scale: 1.03 }}
      transition={{ type: 'spring', stiffness: 300 }}
    >
      <div className="flex items-center gap-3">
        <div className="text-2xl md:text-3xl">
          <Icon size={28} className="text-ink-black" />
        </div>
        <div>
          <div className="text-xs md:text-sm font-bold text-ink-black/60 mb-0.5">{label}</div>
          <div className="handwritten text-2xl md:text-3xl text-ink-black">{value}</div>
        </div>
      </div>
    </motion.div>
  )
}

interface MessageBoxProps {
  type: 'success' | 'error' | 'warning' | 'info'
  title: string
  messages?: string[]
  children?: React.ReactNode
}

function MessageBox({ type, title, messages, children }: MessageBoxProps) {
  const config = {
    success: {
      bg: 'bg-lime-200',
      border: 'border-lime-700',
      text: 'text-lime-900',
      icon: CheckCircle2,
    },
    error: {
      bg: 'bg-red-200',
      border: 'border-red-700',
      text: 'text-red-900',
      icon: XCircle,
    },
    warning: {
      bg: 'bg-yellow-200',
      border: 'border-yellow-700',
      text: 'text-yellow-900',
      icon: AlertTriangle,
    },
    info: {
      bg: 'bg-sky-200',
      border: 'border-sky-700',
      text: 'text-sky-900',
      icon: Info,
    },
  }[type]
  const Icon = config.icon

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={`${config.bg} ${config.text} sticker-border p-4 md:p-5`}
    >
      <div className="flex items-start gap-3">
        <Icon size={22} className="flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <div className="font-bold text-base md:text-lg mb-2">{title}</div>
          {messages && messages.length > 0 && (
            <ul className="space-y-1">
              {messages.map((m, i) => (
                <li key={i} className="flex items-start gap-2 text-sm md:text-base">
                  <span className="mt-1.5 flex-shrink-0 w-1.5 h-1.5 rounded-full bg-current opacity-70" />
                  <span className="break-words">{m}</span>
                </li>
              ))}
            </ul>
          )}
          {children}
        </div>
      </div>
    </motion.div>
  )
}

export default function DataManagementPage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const exportStats = useAppStore((s) => s.getExportStats())
  const exportAllData = useAppStore((s) => s.exportAllData)
  const validateImportData = useAppStore((s) => s.validateImportData)
  const importData = useAppStore((s) => s.importData)
  const resetAllData = useAppStore((s) => s.resetAllData)

  const [fileName, setFileName] = useState<string>('')
  const [rawContent, setRawContent] = useState<string>('')
  const [parsedData, setParsedData] = useState<ExportData | null>(null)
  const [validation, setValidation] = useState<ValidationResult | null>(null)
  const [importMode, setImportMode] = useState<ImportMode>('merge')
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [flashSuccess, setFlashSuccess] = useState(false)

  const triggerRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1)
  }, [])

  useEffect(() => {
    if (validation?.valid && parsedData) {
      triggerRefresh()
    }
  }, [validation, parsedData, triggerRefresh])

  const liveStats: ExportStats = (() => {
    const s = useAppStore.getState()
    const unlockedStories = s.cityStories.filter((cs) => cs.unlocked).length
    return {
      archives: s.archives.length,
      movingRecords: s.movingRecords.length,
      currentPackingItems: s.currentPackingItems.length,
      unlockedStories,
      identityCards: s.identityCards.length,
      totalBytes: exportStats.totalBytes,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  })()

  const handleExport = useCallback(() => {
    setIsExporting(true)
    try {
      const json = exportAllData()
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const ts = new Date()
      const pad = (n: number) => String(n).padStart(2, '0')
      const fname = `street-museum-backup-${ts.getFullYear()}${pad(ts.getMonth() + 1)}${pad(ts.getDate())}-${pad(ts.getHours())}${pad(ts.getMinutes())}.json`
      a.href = url
      a.download = fname
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      triggerRefresh()
      setFlashSuccess(true)
      setTimeout(() => setFlashSuccess(false), 2000)
    } finally {
      setIsExporting(false)
    }
  }, [exportAllData, triggerRefresh])

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      setValidation(null)
      setParsedData(null)
      setImportResult(null)
      setFileName('')
      setRawContent('')
      if (!file) return

      setFileName(file.name)
      const reader = new FileReader()
      reader.onload = (ev) => {
        const text = String(ev.target?.result || '')
        setRawContent(text)
        const result = validateImportData(text)
        setValidation(result)
        if (result.valid) {
          try {
            setParsedData(JSON.parse(text) as ExportData)
          } catch {
            setParsedData(null)
          }
        } else {
          setParsedData(null)
        }
      }
      reader.onerror = () => {
        setValidation({
          valid: false,
          errors: ['文件读取失败，请检查文件是否损坏或重试'],
          warnings: [],
        })
      }
      reader.readAsText(file, 'utf-8')
    },
    [validateImportData],
  )

  const resetFileState = useCallback(() => {
    setFileName('')
    setRawContent('')
    setParsedData(null)
    setValidation(null)
    setImportResult(null)
    setImportMode('merge')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [])

  const handleImport = useCallback(() => {
    if (!validation?.valid || !parsedData) return
    setIsImporting(true)
    try {
      const result = importData(importMode, parsedData)
      setImportResult(result)
      triggerRefresh()
      if (result.success) {
        setFlashSuccess(true)
        setTimeout(() => setFlashSuccess(false), 2500)
      }
    } finally {
      setIsImporting(false)
    }
  }, [validation, parsedData, importMode, importData, triggerRefresh])

  const handleReset = useCallback(() => {
    setIsResetting(true)
    try {
      resetAllData()
      triggerRefresh()
      setShowResetConfirm(false)
      resetFileState()
      setFlashSuccess(true)
      setTimeout(() => setFlashSuccess(false), 2500)
    } finally {
      setIsResetting(false)
    }
  }, [resetAllData, triggerRefresh, resetFileState])

  const totalDataPoints =
    liveStats.archives +
    liveStats.movingRecords +
    liveStats.currentPackingItems +
    liveStats.unlockedStories +
    liveStats.identityCards

  return (
    <PageWrapper key={refreshKey}>
      <AnimatePresence>
        {flashSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -20, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: -20, x: '-50%' }}
            className="fixed top-24 left-1/2 z-[100] bg-alley-green text-white sticker-border px-5 py-3 font-bold flex items-center gap-2"
          >
            <CheckCircle2 size={20} />
            <span>操作成功</span>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 md:mb-10"
      >
        <div className="flex items-center gap-3 mb-3">
          <div className="p-2 bg-neon-orange sticker-border">
            <Database size={28} className="text-white" />
          </div>
          <h1 className="handwritten text-4xl md:text-5xl text-ink-black">数据管理中心</h1>
        </div>
        <p className="text-ink-black/70 text-base md:text-lg max-w-3xl">
          保护你的记忆资产：一键导出全部数据为 JSON 文件备份，换机或清理浏览器后可随时导入恢复。
          <br className="hidden md:block" />
          数据格式版本 <span className="font-bold">v{DATA_FORMAT_VERSION}</span>，跨设备安全迁移。
        </p>
      </motion.div>

      <section className="mb-10 md:mb-12">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="flex items-center gap-2 mb-5"
        >
          <FileArchive size={22} className="text-neon-orange" />
          <h2 className="handwritten text-2xl md:text-3xl text-ink-black">当前数据统计</h2>
          <span className="ml-2 text-sm text-ink-black/50 font-bold">
            共 {totalDataPoints} 条记忆 · {formatBytes(liveStats.totalBytes)}
          </span>
        </motion.div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 md:gap-5">
          <StatCard
            icon={FileArchive}
            label="街头档案"
            value={liveStats.archives}
            color="bg-neon-orange/20"
            rotate={-2}
          />
          <StatCard
            icon={Truck}
            label="搬家记录"
            value={liveStats.movingRecords}
            color="bg-electric-teal/20"
            rotate={1}
          />
          <StatCard
            icon={Package}
            label="打包物品"
            value={liveStats.currentPackingItems}
            color="bg-neon-pink/20"
            rotate={-1}
          />
          <StatCard
            icon={BookOpen}
            label="解锁故事"
            value={liveStats.unlockedStories}
            color="bg-alley-green/20"
            rotate={2}
          />
          <StatCard
            icon={CreditCard}
            label="身份卡片"
            value={liveStats.identityCards}
            color="bg-yellow-300/40"
            rotate={-3}
          />
          <StatCard
            icon={HardDrive}
            label="数据大小"
            value={formatBytes(liveStats.totalBytes)}
            color="bg-wall-cream"
            rotate={1}
          />
        </div>
      </section>

      <section className="mb-10 md:mb-12">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="bg-wall-cream sticker-border p-5 md:p-8 relative"
        >
          <div className="tape absolute -top-3 left-1/2 w-24 h-7 bg-yellow-200/80 -translate-x-1/2 -rotate-3 shadow-md" />
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-5 md:gap-8">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-3">
                <Download size={22} className="text-neon-orange" />
                <h3 className="handwritten text-2xl md:text-3xl text-ink-black">导出全部数据</h3>
              </div>
              <p className="text-ink-black/70 text-sm md:text-base mb-3 max-w-xl">
                将所有档案、搬家记录、打包物品、故事解锁状态、身份卡及用户资料打包为单个 JSON 文件。
                建议定期导出并保存到云盘或其他设备。
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs md:text-sm text-ink-black/60">
                <span className="flex items-center gap-1">
                  <ShieldCheck size={14} />
                  <span>离线导出，纯本地执行</span>
                </span>
                <span className="w-1 h-1 rounded-full bg-ink-black/40" />
                <span>格式版本 v{DATA_FORMAT_VERSION}</span>
                <span className="w-1 h-1 rounded-full bg-ink-black/40" />
                <span>UTF-8 编码 JSON</span>
              </div>
            </div>
            <div className="flex-shrink-0">
              <motion.button
                onClick={handleExport}
                disabled={isExporting}
                className="sticker-btn bg-neon-orange text-white flex items-center gap-2 text-base md:text-lg disabled:opacity-60 disabled:cursor-not-allowed"
                whileHover={!isExporting ? { scale: 1.03 } : {}}
                whileTap={!isExporting ? { scale: 0.97 } : {}}
              >
                {isExporting ? (
                  <RefreshCw size={20} className="animate-spin" />
                ) : (
                  <Download size={20} />
                )}
                <span>{isExporting ? '正在导出…' : '📦 导出 JSON 备份'}</span>
              </motion.button>
            </div>
          </div>
        </motion.div>
      </section>

      <section className="mb-10 md:mb-12">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="bg-wall-cream sticker-border p-5 md:p-8"
        >
          <div className="flex items-center gap-2 mb-5">
            <Upload size={22} className="text-electric-teal" />
            <h3 className="handwritten text-2xl md:text-3xl text-ink-black">导入数据恢复</h3>
          </div>

          <div
            className="border-3 border-dashed border-ink-black/60 bg-white/60 hover:bg-white p-6 md:p-10 text-center cursor-pointer transition-colors"
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleFileSelect}
            />
            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{ repeat: Infinity, duration: 2.5, ease: 'easeInOut' }}
              className="inline-block mb-3"
            >
              <div className="p-4 bg-electric-teal/20 sticker-border inline-block">
                <FileJson size={40} className="text-electric-teal" />
              </div>
            </motion.div>
            <div className="handwritten text-xl md:text-2xl text-ink-black mb-1">
              {fileName || '点击选择 JSON 备份文件'}
            </div>
            <div className="text-sm text-ink-black/60">
              {fileName ? `已选择：${fileName}（点击重新选择）` : '仅支持本应用导出的 .json 文件，最大 50MB'}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {validation && (
              <motion.div
                key="validation"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mt-5 space-y-4"
              >
                {!validation.valid && (
                  <MessageBox
                    type="error"
                    title="文件校验失败，已拒绝导入"
                    messages={validation.errors}
                  />
                )}
                {validation.valid && validation.warnings.length > 0 && (
                  <MessageBox type="warning" title="校验通过，但存在兼容性提示" messages={validation.warnings} />
                )}
                {validation.valid && validation.errors.length === 0 && (
                  <MessageBox type="success" title="文件校验通过，结构完整">
                    {validation.stats && parsedData && (
                      <div className="mt-3 text-sm md:text-base">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span>📅 导出时间：{formatDate(parsedData.exportedAt)}</span>
                          <span>🏷️ 版本：v{parsedData.version}</span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mt-3">
                          <div className="bg-white/70 sticker-border px-2 py-1.5 text-xs md:text-sm">
                            <span className="text-ink-black/60">档案</span>
                            <span className="ml-1 font-bold">{validation.stats.archives}</span>
                          </div>
                          <div className="bg-white/70 sticker-border px-2 py-1.5 text-xs md:text-sm">
                            <span className="text-ink-black/60">搬家</span>
                            <span className="ml-1 font-bold">{validation.stats.movingRecords}</span>
                          </div>
                          <div className="bg-white/70 sticker-border px-2 py-1.5 text-xs md:text-sm">
                            <span className="text-ink-black/60">物品</span>
                            <span className="ml-1 font-bold">{validation.stats.currentPackingItems}</span>
                          </div>
                          <div className="bg-white/70 sticker-border px-2 py-1.5 text-xs md:text-sm">
                            <span className="text-ink-black/60">故事</span>
                            <span className="ml-1 font-bold">{validation.stats.unlockedStories}</span>
                          </div>
                          <div className="bg-white/70 sticker-border px-2 py-1.5 text-xs md:text-sm">
                            <span className="text-ink-black/60">身份卡</span>
                            <span className="ml-1 font-bold">{validation.stats.identityCards}</span>
                          </div>
                        </div>
                        <div className="text-xs text-ink-black/60 mt-2">
                          文件大小：{formatBytes(validation.stats.totalBytes)}
                        </div>
                      </div>
                    )}
                  </MessageBox>
                )}

                {validation.valid && parsedData && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="bg-white/70 sticker-border p-4 md:p-5"
                  >
                    <div className="flex items-center gap-2 mb-3">
                      <ShieldAlert size={20} className="text-neon-pink" />
                      <h4 className="handwritten text-xl text-ink-black">选择导入模式</h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 mb-5">
                      <label
                        className={`relative cursor-pointer sticker-border p-4 transition-all ${
                          importMode === 'merge'
                            ? 'bg-electric-teal/20 ring-2 ring-electric-teal'
                            : 'bg-white hover:bg-white/90'
                        }`}
                      >
                        <input
                          type="radio"
                          name="importMode"
                          value="merge"
                          checked={importMode === 'merge'}
                          onChange={() => setImportMode('merge')}
                          className="absolute top-3 right-3 w-5 h-5 accent-teal-600"
                        />
                        <div className="flex items-center gap-2 mb-2">
                          <Merge size={20} className="text-electric-teal" />
                          <div className="handwritten text-xl text-ink-black">合并导入</div>
                        </div>
                        <p className="text-sm text-ink-black/75 pr-8">
                          保留当前已有数据，将文件中的新数据追加进来。
                          ID 重复的档案/搬家记录/身份卡会被跳过，已解锁的故事会自动补锁。
                          <span className="block mt-1 font-bold text-electric-teal">
                            ✅ 推荐：适合从其他设备补充新内容
                          </span>
                        </p>
                      </label>

                      <label
                        className={`relative cursor-pointer sticker-border p-4 transition-all ${
                          importMode === 'replace'
                            ? 'bg-neon-pink/20 ring-2 ring-neon-pink'
                            : 'bg-white hover:bg-white/90'
                        }`}
                      >
                        <input
                          type="radio"
                          name="importMode"
                          value="replace"
                          checked={importMode === 'replace'}
                          onChange={() => setImportMode('replace')}
                          className="absolute top-3 right-3 w-5 h-5 accent-pink-600"
                        />
                        <div className="flex items-center gap-2 mb-2">
                          <RotateCcw size={20} className="text-neon-pink" />
                          <div className="handwritten text-xl text-ink-black">覆盖导入</div>
                        </div>
                        <p className="text-sm text-ink-black/75 pr-8">
                          <span className="font-bold text-neon-pink">⚠️ 危险：</span>
                          清空当前所有数据，用文件中的内容完全替换。
                          此操作不可逆，请确保已导出当前数据作为备份。
                          <span className="block mt-1 font-bold">
                            🎯 适合：换机恢复、还原到某个时间点
                          </span>
                        </p>
                      </label>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <motion.button
                        onClick={handleImport}
                        disabled={isImporting}
                        className="sticker-btn bg-alley-green text-white flex items-center justify-center gap-2 text-base md:text-lg flex-1 disabled:opacity-60 disabled:cursor-not-allowed"
                        whileHover={!isImporting ? { scale: 1.02 } : {}}
                        whileTap={!isImporting ? { scale: 0.98 } : {}}
                      >
                        {isImporting ? (
                          <RefreshCw size={20} className="animate-spin" />
                        ) : (
                          <Upload size={20} />
                        )}
                        <span>
                          {isImporting
                            ? '正在导入…'
                            : importMode === 'merge'
                            ? '🔀 开始合并导入'
                            : '🔄 开始覆盖导入'}
                        </span>
                      </motion.button>
                      <button
                        onClick={resetFileState}
                        className="sticker-btn bg-wall-cream text-ink-black text-base md:text-lg"
                      >
                        取消 / 重新选择
                      </button>
                    </div>
                  </motion.div>
                )}

                {importResult && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    {!importResult.success && (
                      <MessageBox
                        type="error"
                        title="导入失败，已自动回滚，数据未受影响"
                        messages={importResult.errors}
                      />
                    )}
                    {importResult.success && (
                      <>
                        {importResult.warnings.length > 0 && (
                          <MessageBox type="warning" title="导入完成，但存在提示" messages={importResult.warnings} />
                        )}
                        <MessageBox
                          type="success"
                          title={
                            importMode === 'replace'
                              ? '✅ 覆盖导入完成，所有数据已还原'
                              : '✅ 合并导入完成，页面数据已自动刷新'
                          }
                        >
                          {importResult.imported && (
                            <div className="mt-2">
                              <div className="text-sm font-bold mb-2">导入明细：</div>
                              <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs md:text-sm">
                                <div className="bg-white/80 sticker-border px-2 py-1.5">
                                  档案 +{importResult.imported.archives}
                                </div>
                                <div className="bg-white/80 sticker-border px-2 py-1.5">
                                  搬家 +{importResult.imported.movingRecords}
                                </div>
                                <div className="bg-white/80 sticker-border px-2 py-1.5">
                                  物品 +{importResult.imported.currentPackingItems}
                                </div>
                                <div className="bg-white/80 sticker-border px-2 py-1.5">
                                  故事 +{importResult.imported.unlockedStories}
                                </div>
                                <div className="bg-white/80 sticker-border px-2 py-1.5">
                                  身份卡 +{importResult.imported.identityCards}
                                </div>
                              </div>
                              {importResult.skipped &&
                                (importResult.skipped.archives > 0 ||
                                  importResult.skipped.movingRecords > 0 ||
                                  importResult.skipped.identityCards > 0) && (
                                  <div className="mt-3 text-sm text-ink-black/70">
                                    跳过重复条目：档案 {importResult.skipped.archives}、搬家{' '}
                                    {importResult.skipped.movingRecords}、身份卡 {importResult.skipped.identityCards}
                                  </div>
                                )}
                            </div>
                          )}
                        </MessageBox>
                      </>
                    )}
                  </motion.div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </section>

      <section className="mb-10">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.25 }}
          className="bg-red-100/60 sticker-border p-5 md:p-8"
        >
          <div className="flex items-center gap-2 mb-3">
            <Trash2 size={22} className="text-red-600" />
            <h3 className="handwritten text-2xl md:text-3xl text-red-800">危险操作</h3>
          </div>
          <p className="text-ink-black/75 text-sm md:text-base mb-5 max-w-2xl">
            清空本设备上的所有数据（档案、搬家记录、打包物品、故事解锁、身份卡、昵称头像），恢复到刚安装状态。
            <span className="font-bold text-red-700"> 此操作不可撤销，请务必先导出备份！</span>
          </p>
          <AnimatePresence mode="wait">
            {!showResetConfirm ? (
              <motion.button
                key="reset-btn"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowResetConfirm(true)}
                className="sticker-btn bg-red-500 text-white flex items-center gap-2"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <Trash2 size={18} />
                <span>🗑️ 清空全部数据</span>
              </motion.button>
            ) : (
              <motion.div
                key="reset-confirm"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="bg-white sticker-border p-4 md:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4"
              >
                <div className="flex-1 text-sm md:text-base text-ink-black/80">
                  <span className="font-bold text-red-700">确定要清空所有数据吗？</span>
                  <br className="hidden sm:block" />
                  清空后将无法恢复，除非你有之前导出的 JSON 备份。
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button
                    onClick={() => setShowResetConfirm(false)}
                    className="sticker-btn bg-wall-cream text-ink-black"
                  >
                    再想想
                  </button>
                  <motion.button
                    onClick={handleReset}
                    disabled={isResetting}
                    className="sticker-btn bg-red-500 text-white flex items-center gap-2 disabled:opacity-60"
                    whileTap={{ scale: 0.97 }}
                  >
                    {isResetting ? (
                      <RefreshCw size={18} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={18} />
                    )}
                    <span>{isResetting ? '清空中…' : '确认清空'}</span>
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </section>

      <section>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="bg-sky-100/70 sticker-border p-5 md:p-6"
        >
          <div className="flex items-start gap-3">
            <Info size={22} className="text-sky-700 flex-shrink-0 mt-0.5" />
            <div className="text-sm md:text-base text-sky-900">
              <div className="font-bold mb-2 handwritten text-lg md:text-xl">💡 使用提示</div>
              <ul className="space-y-1.5 list-disc list-inside">
                <li>导出的 JSON 文件可复制到另一台设备，通过「导入数据恢复」还原你的全部记忆。</li>
                <li>清除浏览器数据 / 更换浏览器 / 无痕模式退出都会导致本地数据丢失，建议每次大更新后都导出一次。</li>
                <li>合并模式下，<b>相同 ID 的条目</b>不会被覆盖，故事解锁只会「补锁」不会「回锁」。</li>
                <li>如果导入失败，会自动保留原数据，不会出现部分导入的状态。</li>
              </ul>
            </div>
          </div>
        </motion.div>
      </section>
    </PageWrapper>
  )
}
