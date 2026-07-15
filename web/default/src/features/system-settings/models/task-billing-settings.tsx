/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { Code2, Copy, Eye, Plus, Search, Trash2 } from 'lucide-react'
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { StaticDataTable } from '@/components/data-table'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

import { useUpdateOption } from '../hooks/use-update-option'

const OPTION_KEY = 'task_billing_setting.mode'

export const TASK_BILLING_MODE_PER_CALL = 'per_call'
export const TASK_BILLING_MODE_PER_SECOND = 'per_second'

export type TaskBillingMode =
  | typeof TASK_BILLING_MODE_PER_CALL
  | typeof TASK_BILLING_MODE_PER_SECOND

type TaskBillingRow = {
  id: number
  model: string
  mode: TaskBillingMode
}

function normalizeMode(value: unknown): TaskBillingMode | null {
  if (typeof value !== 'string') return null
  const mode = value.trim().toLowerCase()
  if (mode === TASK_BILLING_MODE_PER_CALL) return TASK_BILLING_MODE_PER_CALL
  if (mode === TASK_BILLING_MODE_PER_SECOND) return TASK_BILLING_MODE_PER_SECOND
  return null
}

function rowsToObject(rows: TaskBillingRow[]): Record<string, TaskBillingMode> {
  const modes: Record<string, TaskBillingMode> = {}
  for (const row of rows) {
    const model = row.model.trim()
    if (!model) continue
    modes[model] = row.mode
  }
  return modes
}

function objectToRows(
  modes: Record<string, TaskBillingMode>
): TaskBillingRow[] {
  return Object.entries(modes)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([model, mode], index) => ({
      id: index + 1,
      model,
      mode,
    }))
}

function parseInitialModes(
  rawValue: string | undefined
): Record<string, TaskBillingMode> {
  if (!rawValue) return {}
  try {
    const parsed = JSON.parse(rawValue) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    const modes: Record<string, TaskBillingMode> = {}
    for (const [model, value] of Object.entries(
      parsed as Record<string, unknown>
    )) {
      const mode = normalizeMode(value)
      if (!model.trim() || !mode) continue
      modes[model.trim()] = mode
    }
    return modes
  } catch {
    return {}
  }
}

function stableModesJson(modes: Record<string, TaskBillingMode>): string {
  const sorted = Object.fromEntries(
    Object.entries(modes).sort(([a], [b]) => a.localeCompare(b))
  )
  return JSON.stringify(sorted)
}

type TaskBillingSettingsProps = {
  defaultValue: string
}

export const TaskBillingSettings = memo(function TaskBillingSettings({
  defaultValue,
}: TaskBillingSettingsProps) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()
  const [editMode, setEditMode] = useState<'visual' | 'json'>('visual')
  const [rows, setRows] = useState<TaskBillingRow[]>([])
  const [jsonText, setJsonText] = useState('{}')
  const [jsonError, setJsonError] = useState('')
  const [nextRowId, setNextRowId] = useState(1)
  const [search, setSearch] = useState('')
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false)
  const [savedSnapshot, setSavedSnapshot] = useState('{}')

  useEffect(() => {
    const modes = parseInitialModes(defaultValue)
    const initialRows = objectToRows(modes)
    const snapshot = stableModesJson(modes)
    setRows(initialRows)
    setJsonText(JSON.stringify(modes, null, 2))
    setJsonError('')
    setNextRowId(initialRows.length + 1)
    setSavedSnapshot(snapshot)
    setSearch('')
  }, [defaultValue])

  const currentModes = useMemo(() => rowsToObject(rows), [rows])
  const currentSnapshot = useMemo(
    () => stableModesJson(currentModes),
    [currentModes]
  )
  const isDirty = currentSnapshot !== savedSnapshot

  const stats = useMemo(() => {
    let perCall = 0
    let perSecond = 0
    for (const mode of Object.values(currentModes)) {
      if (mode === TASK_BILLING_MODE_PER_CALL) perCall += 1
      else perSecond += 1
    }
    return {
      total: Object.keys(currentModes).length,
      perCall,
      perSecond,
    }
  }, [currentModes])

  const duplicateModels = useMemo(() => {
    const counts = new Map<string, number>()
    for (const row of rows) {
      const name = row.model.trim().toLowerCase()
      if (!name) continue
      counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    return new Set(
      [...counts.entries()]
        .filter(([, count]) => count > 1)
        .map(([name]) => name)
    )
  }, [rows])

  const filteredRows = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    if (!keyword) return rows
    return rows.filter((row) => row.model.toLowerCase().includes(keyword))
  }, [rows, search])

  const syncFromRows = useCallback((nextRows: TaskBillingRow[]) => {
    setRows(nextRows)
    setJsonText(JSON.stringify(rowsToObject(nextRows), null, 2))
    setJsonError('')
  }, [])

  const handleJsonChange = useCallback(
    (text: string) => {
      setJsonText(text)
      try {
        const parsed = JSON.parse(text) as unknown
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          setJsonError(t('JSON must be an object'))
          return
        }
        const modes: Record<string, TaskBillingMode> = {}
        for (const [model, value] of Object.entries(
          parsed as Record<string, unknown>
        )) {
          const mode = normalizeMode(value)
          if (!model.trim()) continue
          if (!mode) {
            setJsonError(
              t(
                'Mode must be per-call or per-second for model {{model}}',
                { model }
              )
            )
            return
          }
          modes[model.trim()] = mode
        }
        const nextRows = objectToRows(modes)
        setRows(nextRows)
        setNextRowId(nextRows.length + 1)
        setJsonError('')
      } catch (error) {
        setJsonError(error instanceof Error ? error.message : t('Invalid JSON'))
      }
    },
    [t]
  )

  const updateRow = useCallback(
    (id: number, field: 'model' | 'mode', value: string | TaskBillingMode) => {
      syncFromRows(
        rows.map((row) =>
          row.id === id
            ? {
                ...row,
                [field]: value,
              }
            : row
        )
      )
    },
    [rows, syncFromRows]
  )

  const addRow = useCallback(() => {
    const newRow: TaskBillingRow = {
      id: nextRowId,
      model: '',
      mode: TASK_BILLING_MODE_PER_CALL,
    }
    setNextRowId((prev) => prev + 1)
    syncFromRows([newRow, ...rows])
    setSearch('')
  }, [nextRowId, rows, syncFromRows])

  const removeRow = useCallback(
    (id: number) => {
      syncFromRows(rows.filter((row) => row.id !== id))
    },
    [rows, syncFromRows]
  )

  const clearAll = useCallback(() => {
    setRows([])
    setJsonText('{}')
    setJsonError('')
    setNextRowId(1)
    setSearch('')
    setClearConfirmOpen(false)
  }, [])

  const handleCopyJson = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(jsonText)
      toast.success(t('Copied to clipboard'))
    } catch {
      toast.error(t('Failed to copy'))
    }
  }, [jsonText, t])

  const handleSave = useCallback(async () => {
    if (editMode === 'json' && jsonError) {
      toast.error(t('Please fix JSON errors before saving'))
      return
    }
    if (rows.some((row) => !row.model.trim())) {
      toast.error(t('Please fill in all model names'))
      return
    }
    if (duplicateModels.size > 0) {
      toast.error(t('Duplicate model names are not allowed'))
      return
    }
    await updateOption.mutateAsync({
      key: OPTION_KEY,
      value: JSON.stringify(currentModes),
    })
    setSavedSnapshot(currentSnapshot)
  }, [
    currentModes,
    currentSnapshot,
    duplicateModels.size,
    editMode,
    jsonError,
    rows,
    t,
    updateOption,
  ])

  const toggleEditMode = useCallback(() => {
    setEditMode((prev) => (prev === 'visual' ? 'json' : 'visual'))
  }, [])

  return (
    <div className='space-y-4'>
      <Alert>
        <AlertDescription className='space-y-3 text-sm'>
          <div className='font-medium'>{t('Task model billing mode')}</div>
          <div className='text-muted-foreground'>
            {t(
              'Only affects video/async task models. Chat models still use model pricing tabs above.'
            )}
          </div>
          <div className='grid gap-2 md:grid-cols-2'>
            <div className='bg-background/60 rounded-md border p-3'>
              <div className='mb-1 flex items-center gap-2 font-medium'>
                <Badge variant='secondary'>{t('Per-call billing')}</Badge>
              </div>
              <p className='text-muted-foreground text-xs leading-relaxed'>
                {t(
                  'Charge once per task using ModelPrice. Duration and resolution ratios are ignored.'
                )}
              </p>
            </div>
            <div className='bg-background/60 rounded-md border p-3'>
              <div className='mb-1 flex items-center gap-2 font-medium'>
                <Badge variant='outline'>{t('Per-second billing')}</Badge>
              </div>
              <p className='text-muted-foreground text-xs leading-relaxed'>
                {t(
                  'Charge by duration and other ratios (default for unconfigured models).'
                )}
              </p>
            </div>
          </div>
          <div className='text-muted-foreground text-xs'>
            {t(
              'Environment variable TASK_PRICE_PATCH still overrides this page for listed models.'
            )}
          </div>
        </AlertDescription>
      </Alert>

      <div className='flex flex-wrap items-center gap-2 text-sm'>
        <Badge variant='secondary'>
          {t('Configured {{count}}', { count: stats.total })}
        </Badge>
        <Badge variant='secondary'>
          {t('Per-call {{count}}', { count: stats.perCall })}
        </Badge>
        <Badge variant='outline'>
          {t('Per-second {{count}}', { count: stats.perSecond })}
        </Badge>
        {isDirty && (
          <Badge variant='destructive' className='font-normal'>
            {t('Unsaved changes')}
          </Badge>
        )}
      </div>

      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex flex-wrap items-center gap-2'>
          {editMode === 'visual' ? (
            <>
              <Button variant='outline' size='sm' onClick={addRow}>
                <Plus className='mr-2 h-4 w-4' />
                {t('Add model')}
              </Button>
              <Button
                variant='ghost'
                size='sm'
                onClick={() => setClearConfirmOpen(true)}
                disabled={rows.length === 0}
              >
                {t('Clear all')}
              </Button>
              <div className='relative'>
                <Search className='text-muted-foreground absolute top-1/2 left-2 h-4 w-4 -translate-y-1/2' />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('Search model name')}
                  className='h-8 w-[200px] pl-8'
                />
              </div>
            </>
          ) : (
            <>
              <Button variant='ghost' size='sm' onClick={handleCopyJson}>
                <Copy className='mr-2 h-4 w-4' />
                {t('Copy')}
              </Button>
              <Button
                variant='ghost'
                size='sm'
                onClick={() => setClearConfirmOpen(true)}
                disabled={rows.length === 0 && jsonText.trim() === '{}'}
              >
                {t('Clear all')}
              </Button>
            </>
          )}
        </div>
        <Button variant='outline' size='sm' onClick={toggleEditMode}>
          {editMode === 'visual' ? (
            <>
              <Code2 className='mr-2 h-4 w-4' />
              {t('Switch to JSON')}
            </>
          ) : (
            <>
              <Eye className='mr-2 h-4 w-4' />
              {t('Switch to Visual')}
            </>
          )}
        </Button>
      </div>

      {editMode === 'visual' ? (
        <StaticDataTable
          data={filteredRows}
          getRowKey={(row) => row.id}
          emptyClassName='text-muted-foreground py-8'
          emptyContent={
            search.trim()
              ? t('No matching models')
              : t('No task models configured yet. Click "Add model" to start.')
          }
          columns={[
            {
              id: 'model',
              header: t('Model name'),
              cell: (row) => {
                const isDuplicate = duplicateModels.has(
                  row.model.trim().toLowerCase()
                )
                return (
                  <div className='space-y-1'>
                    <Input
                      value={row.model}
                      placeholder={t('e.g. sora-2 / kling-v1')}
                      className={cn(isDuplicate && 'border-destructive')}
                      onChange={(e) =>
                        updateRow(row.id, 'model', e.target.value)
                      }
                    />
                    {isDuplicate && (
                      <p className='text-destructive text-xs'>
                        {t('Duplicate model name')}
                      </p>
                    )}
                  </div>
                )
              },
            },
            {
              id: 'mode',
              header: t('Billing mode'),
              className: 'w-[260px]',
              cell: (row) => (
                <Select
                  value={row.mode}
                  onValueChange={(value) => {
                    const mode = normalizeMode(value)
                    if (!mode) return
                    updateRow(row.id, 'mode', mode)
                  }}
                >
                  <SelectTrigger className='w-full'>
                    <SelectValue placeholder={t('Billing mode')} />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectItem value={TASK_BILLING_MODE_PER_CALL}>
                      {t('Per-call billing')}
                    </SelectItem>
                    <SelectItem value={TASK_BILLING_MODE_PER_SECOND}>
                      {t('Per-second billing')}
                    </SelectItem>
                  </SelectContent>
                </Select>
              ),
            },
            {
              id: 'actions',
              header: t('Actions'),
              className: 'w-[80px] text-right',
              cellClassName: 'text-right',
              cell: (row) => (
                <Button
                  variant='ghost'
                  size='icon'
                  onClick={() => removeRow(row.id)}
                  aria-label={t('Delete')}
                >
                  <Trash2 className='text-destructive h-4 w-4' />
                </Button>
              ),
            },
          ]}
        />
      ) : (
        <div className='space-y-2'>
          <p className='text-muted-foreground text-xs'>
            {t(
              'JSON keys are model names; values must be per_call or per_second.'
            )}
          </p>
          <Textarea
            value={jsonText}
            onChange={(e) => handleJsonChange(e.target.value)}
            className='font-mono text-sm'
            rows={12}
            spellCheck={false}
            placeholder={'{\n  "sora-2": "per_call",\n  "kling-v1": "per_second"\n}'}
          />
          {jsonError && <p className='text-destructive text-sm'>{jsonError}</p>}
        </div>
      )}

      <div className='flex flex-wrap items-center justify-between gap-2'>
        <p className='text-muted-foreground text-xs'>
          {isDirty
            ? t('You have unsaved changes')
            : t('All changes are saved')}
        </p>
        <Button
          onClick={handleSave}
          disabled={
            updateOption.isPending ||
            !isDirty ||
            (editMode === 'json' && !!jsonError) ||
            duplicateModels.size > 0
          }
        >
          {updateOption.isPending
            ? t('Saving...')
            : t('Save task billing modes')}
        </Button>
      </div>

      <ConfirmDialog
        open={clearConfirmOpen}
        onOpenChange={setClearConfirmOpen}
        title={t('Clear all task billing modes?')}
        desc={t(
          'All configured models will fall back to per-second billing until you add them again.'
        )}
        destructive
        handleConfirm={clearAll}
        confirmText={t('Clear all')}
      />
    </div>
  )
})
