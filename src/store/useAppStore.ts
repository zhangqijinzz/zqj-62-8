import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  StreetArchive,
  MovingRecord,
  CityStory,
  IdentityCard,
  UserProfile,
  PackedItem,
  ExportData,
  ExportStats,
  ValidationResult,
  ImportResult,
  ImportMode,
} from '@/types'
import { DATA_FORMAT_VERSION } from '@/types'
import { cityStories as initialCityStories } from '@/data/cityStories'

const APP_ID = 'chengzhongcun-street-museum'

function semverCompare(a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    const na = pa[i] || 0
    const nb = pb[i] || 0
    if (na > nb) return 1
    if (na < nb) return -1
  }
  return 0
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function isArrayOf<T>(v: unknown, check: (item: unknown) => item is T): v is T[] {
  return Array.isArray(v) && v.every(check)
}

function isString(v: unknown): v is string {
  return typeof v === 'string'
}

function isNumber(v: unknown): v is number {
  return typeof v === 'number' && !Number.isNaN(v)
}

function isBoolean(v: unknown): v is boolean {
  return typeof v === 'boolean'
}

function isValidStreetArchive(v: unknown): v is StreetArchive {
  if (!isObject(v)) return false
  if (!isString(v.id) || v.id.length === 0) return false
  if (!isString(v.imageUrl)) return false
  if (!isString(v.title)) return false
  if (!isString(v.category)) return false
  if (!isString(v.story)) return false
  if (!isNumber(v.createdAt)) return false
  if (
    !Array.isArray(v.elements) ||
    !(v.elements as unknown[]).every(
      (e) =>
        isObject(e) &&
        isString((e as { label?: unknown }).label) &&
        isNumber((e as { x?: unknown }).x) &&
        isNumber((e as { y?: unknown }).y),
    )
  ) {
    return false
  }
  return true
}

function isValidPackedItem(v: unknown): v is PackedItem {
  if (!isObject(v)) return false
  if (!isString(v.id) || v.id.length === 0) return false
  if (!isString(v.templateId)) return false
  if (!isString(v.name)) return false
  if (!isString(v.category)) return false
  if (!isString(v.size)) return false
  if (!isString(v.memoryStory)) return false
  if (!isString(v.emoji)) return false
  if (!isNumber(v.gridX)) return false
  if (!isNumber(v.gridY)) return false
  return true
}

function isValidMovingRecord(v: unknown): v is MovingRecord {
  if (!isObject(v)) return false
  if (!isString(v.id) || v.id.length === 0) return false
  if (!isString(v.fromAddress)) return false
  if (!isString(v.toAddress)) return false
  if (!isString(v.moveDate)) return false
  if (!isString(v.description)) return false
  if (!isArrayOf(v.items, isValidPackedItem)) return false
  return true
}

function isValidCityStory(v: unknown): v is CityStory {
  if (!isObject(v)) return false
  if (!isString(v.id) || v.id.length === 0) return false
  if (!isString(v.title)) return false
  if (!isString(v.location)) return false
  if (!isString(v.content)) return false
  if (!isBoolean(v.unlocked)) return false
  return true
}

function isValidIdentityCard(v: unknown): v is IdentityCard {
  if (!isObject(v)) return false
  if (!isString(v.id) || v.id.length === 0) return false
  if (!Array.isArray(v.selectedFragments) || !v.selectedFragments.every(isString)) return false
  if (!isString(v.nickname)) return false
  if (!isString(v.personalQuote)) return false
  if (!isNumber(v.createdAt)) return false
  return true
}

function isValidUserProfile(v: unknown): v is UserProfile {
  if (!isObject(v)) return false
  if (!isString(v.nickname)) return false
  if (!isString(v.avatar)) return false
  return true
}

interface AppState {
  profile: UserProfile
  archives: StreetArchive[]
  movingRecords: MovingRecord[]
  currentPackingItems: PackedItem[]
  cityStories: CityStory[]
  identityCards: IdentityCard[]
  setProfile: (profile: UserProfile) => void
  addArchive: (archive: StreetArchive) => void
  removeArchive: (id: string) => void
  addMovingRecord: (record: MovingRecord) => void
  setCurrentPackingItems: (items: PackedItem[]) => void
  unlockStory: (storyId: string) => void
  addIdentityCard: (card: IdentityCard) => void
  getExportStats: () => ExportStats
  exportAllData: () => string
  validateImportData: (raw: string) => ValidationResult
  importData: (mode: ImportMode, data: ExportData) => ImportResult
  resetAllData: () => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      profile: {
        nickname: '流动少年',
        avatar: '🧑',
      },
      archives: [],
      movingRecords: [],
      currentPackingItems: [],
      cityStories: initialCityStories,
      identityCards: [],
      setProfile: (profile) => set({ profile }),
      addArchive: (archive) =>
        set((state) => ({ archives: [archive, ...state.archives] })),
      removeArchive: (id) =>
        set((state) => ({ archives: state.archives.filter((a) => a.id !== id) })),
      addMovingRecord: (record) =>
        set((state) => ({ movingRecords: [record, ...state.movingRecords] })),
      setCurrentPackingItems: (items) => set({ currentPackingItems: items }),
      unlockStory: (storyId) =>
        set((state) => ({
          cityStories: state.cityStories.map((s) =>
            s.id === storyId ? { ...s, unlocked: true } : s,
          ),
        })),
      addIdentityCard: (card) =>
        set((state) => ({ identityCards: [card, ...state.identityCards] })),

      getExportStats: () => {
        const s = get()
        const unlockedStories = s.cityStories.filter((cs) => cs.unlocked).length
        const payload: ExportData = {
          version: DATA_FORMAT_VERSION,
          exportedAt: Date.now(),
          appId: APP_ID,
          profile: s.profile,
          archives: s.archives,
          movingRecords: s.movingRecords,
          currentPackingItems: s.currentPackingItems,
          cityStories: s.cityStories,
          identityCards: s.identityCards,
        }
        const totalBytes = new Blob([JSON.stringify(payload)]).size
        return {
          archives: s.archives.length,
          movingRecords: s.movingRecords.length,
          currentPackingItems: s.currentPackingItems.length,
          unlockedStories,
          identityCards: s.identityCards.length,
          totalBytes,
        }
      },

      exportAllData: () => {
        const s = get()
        const payload: ExportData = {
          version: DATA_FORMAT_VERSION,
          exportedAt: Date.now(),
          appId: APP_ID,
          profile: s.profile,
          archives: s.archives,
          movingRecords: s.movingRecords,
          currentPackingItems: s.currentPackingItems,
          cityStories: s.cityStories,
          identityCards: s.identityCards,
        }
        return JSON.stringify(payload, null, 2)
      },

      validateImportData: (raw: string): ValidationResult => {
        const errors: string[] = []
        const warnings: string[] = []
        let parsed: unknown

        try {
          parsed = JSON.parse(raw)
        } catch (e) {
          return {
            valid: false,
            errors: ['文件不是有效的 JSON 格式，解析失败：' + (e as Error).message],
            warnings: [],
          }
        }

        if (!isObject(parsed)) {
          return { valid: false, errors: ['根节点必须是 JSON 对象'], warnings: [] }
        }

        if ((parsed as { appId?: unknown }).appId !== APP_ID) {
          errors.push('文件 appId 不匹配，此文件不属于「城中村少年街头博物馆」应用')
        }

        const version = (parsed as { version?: unknown }).version
        if (!isString(version) || version.length === 0) {
          errors.push('缺少 version 字段或格式无效')
        } else {
          const cmp = semverCompare(version, DATA_FORMAT_VERSION)
          if (cmp > 0) {
            errors.push(
              `文件版本 (${version}) 高于当前应用版本 (${DATA_FORMAT_VERSION})，请先升级应用再导入`,
            )
          } else if (cmp < 0) {
            warnings.push(
              `文件版本 (${version}) 低于当前应用版本 (${DATA_FORMAT_VERSION})，将尝试兼容导入`,
            )
          }
        }

        const exportedAt = (parsed as { exportedAt?: unknown }).exportedAt
        if (!isNumber(exportedAt)) {
          warnings.push('缺少 exportedAt 字段，无法确认导出时间')
        }

        if (!isValidUserProfile((parsed as { profile?: unknown }).profile)) {
          errors.push('profile 字段缺失或结构损坏')
        }
        if (!isArrayOf((parsed as { archives?: unknown }).archives, isValidStreetArchive)) {
          errors.push('archives 字段缺失或存在损坏条目')
        }
        if (!isArrayOf((parsed as { movingRecords?: unknown }).movingRecords, isValidMovingRecord)) {
          errors.push('movingRecords 字段缺失或存在损坏条目')
        }
        if (!isArrayOf((parsed as { currentPackingItems?: unknown }).currentPackingItems, isValidPackedItem)) {
          errors.push('currentPackingItems 字段缺失或存在损坏条目')
        }
        if (!isArrayOf((parsed as { cityStories?: unknown }).cityStories, isValidCityStory)) {
          errors.push('cityStories 字段缺失或存在损坏条目')
        }
        if (!isArrayOf((parsed as { identityCards?: unknown }).identityCards, isValidIdentityCard)) {
          errors.push('identityCards 字段缺失或存在损坏条目')
        }

        const valid = errors.length === 0
        const result: ValidationResult = { valid, errors, warnings }

        if (valid) {
          const d = parsed as unknown as ExportData
          const totalBytes = new Blob([raw]).size
          result.stats = {
            archives: d.archives.length,
            movingRecords: d.movingRecords.length,
            currentPackingItems: d.currentPackingItems.length,
            unlockedStories: d.cityStories.filter((cs) => cs.unlocked).length,
            identityCards: d.identityCards.length,
            totalBytes,
          }
        }

        return result
      },

      importData: (mode: ImportMode, data: ExportData): ImportResult => {
        const errors: string[] = []
        const warnings: string[] = []
        const imported = {
          archives: 0,
          movingRecords: 0,
          currentPackingItems: 0,
          unlockedStories: 0,
          identityCards: 0,
        }
        const skipped = {
          archives: 0,
          movingRecords: 0,
          identityCards: 0,
        }

        try {
          if (mode === 'replace') {
            set({
              profile: data.profile,
              archives: [...data.archives],
              movingRecords: [...data.movingRecords],
              currentPackingItems: [...data.currentPackingItems],
              cityStories: data.cityStories.length > 0 ? [...data.cityStories] : initialCityStories,
              identityCards: [...data.identityCards],
            })
            imported.archives = data.archives.length
            imported.movingRecords = data.movingRecords.length
            imported.currentPackingItems = data.currentPackingItems.length
            imported.unlockedStories = data.cityStories.filter((cs) => cs.unlocked).length
            imported.identityCards = data.identityCards.length
          } else {
            const current = get()

            set({ profile: data.profile })

            const existingArchiveIds = new Set(current.archives.map((a) => a.id))
            const mergedArchives = [...current.archives]
            for (const a of data.archives) {
              if (existingArchiveIds.has(a.id)) {
                skipped.archives++
              } else {
                mergedArchives.unshift(a)
                imported.archives++
              }
            }

            const existingRecordIds = new Set(current.movingRecords.map((r) => r.id))
            const mergedRecords = [...current.movingRecords]
            for (const r of data.movingRecords) {
              if (existingRecordIds.has(r.id)) {
                skipped.movingRecords++
              } else {
                mergedRecords.unshift(r)
                imported.movingRecords++
              }
            }

            const mergedPacking =
              data.currentPackingItems.length > 0 ? [...data.currentPackingItems] : current.currentPackingItems
            imported.currentPackingItems =
              data.currentPackingItems.length > 0 ? data.currentPackingItems.length : 0

            const storyMap = new Map<string, CityStory>()
            for (const s of current.cityStories) {
              storyMap.set(s.id, s)
            }
            let newlyUnlocked = 0
            let newStoryUnlocked = 0
            for (const s of data.cityStories) {
              const existing = storyMap.get(s.id)
              if (existing) {
                if (!existing.unlocked && s.unlocked) {
                  storyMap.set(s.id, { ...existing, unlocked: true })
                  newlyUnlocked++
                }
              } else {
                storyMap.set(s.id, s)
                if (s.unlocked) newStoryUnlocked++
              }
            }
            const mergedStories: CityStory[] = []
            for (const s of current.cityStories) {
              const updated = storyMap.get(s.id)
              if (updated) mergedStories.push(updated)
            }
            for (const s of data.cityStories) {
              if (!current.cityStories.some((cs) => cs.id === s.id)) {
                mergedStories.push(s)
              }
            }
            imported.unlockedStories = newlyUnlocked + newStoryUnlocked

            const existingCardIds = new Set(current.identityCards.map((c) => c.id))
            const mergedCards = [...current.identityCards]
            for (const c of data.identityCards) {
              if (existingCardIds.has(c.id)) {
                skipped.identityCards++
              } else {
                mergedCards.unshift(c)
                imported.identityCards++
              }
            }

            set({
              archives: mergedArchives,
              movingRecords: mergedRecords,
              currentPackingItems: mergedPacking,
              cityStories: mergedStories,
              identityCards: mergedCards,
            })
          }

          const totalImported =
            imported.archives +
            imported.movingRecords +
            imported.currentPackingItems +
            imported.unlockedStories +
            imported.identityCards
          const totalSkipped = skipped.archives + skipped.movingRecords + skipped.identityCards
          if (totalSkipped > 0) {
            warnings.push(
              `共跳过 ${totalSkipped} 条重复数据（ID 已存在），已成功导入 ${totalImported} 条新数据`,
            )
          }
        } catch (e) {
          errors.push('导入过程中发生异常：' + (e as Error).message)
        }

        const success = errors.length === 0
        return {
          success,
          errors,
          warnings,
          imported: success ? imported : undefined,
          skipped: success && mode === 'merge' ? skipped : undefined,
        }
      },

      resetAllData: () => {
        set({
          profile: { nickname: '流动少年', avatar: '🧑' },
          archives: [],
          movingRecords: [],
          currentPackingItems: [],
          cityStories: initialCityStories.map((s) => ({ ...s, unlocked: false })),
          identityCards: [],
        })
      },
    }),
    {
      name: 'street-museum-storage',
    },
  ),
)
