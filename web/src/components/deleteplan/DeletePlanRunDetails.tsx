
import { deletePlanExcludeReasonKey } from "@/components/deleteplan/deletePlanLabels"
import { getFieldLabel } from "@/components/query-builder/constants"
import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PathCell } from "@/components/ui/path-cell"
import { getStateLabel } from "@/lib/torrent-state-utils"
import { formatBytes } from "@/lib/utils"
import type { DeletePlanRow, DeletePlanRun, KeyRule } from "@/types"
import type { TFunction } from "i18next"
import { AlertTriangle, ChevronRight } from "lucide-react"
import { Fragment, useState } from "react"
import { useTranslation } from "react-i18next"

export interface DeletePlanStat {
  label: string
  value: string
}

export function DeletePlanStatGrid({ stats }: { stats: DeletePlanStat[] }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {stats.map((stat) => (
        <div key={stat.label} className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">{stat.label}</p>
          <p className="font-mono text-sm">{stat.value}</p>
        </div>
      ))}
    </div>
  )
}

export function DeletePlanTotalsGrid({ run }: { run: DeletePlanRun }) {
  const { t } = useTranslation("instances")

  return (
    <DeletePlanStatGrid
      stats={[
        { label: t("preferences.deletePlanPreview.target"), value: formatBytes(run.targetBytes) },
        { label: t("preferences.deletePlanPreview.planned"), value: formatBytes(run.plannedBytes) },
        { label: t("preferences.deletePlanPreview.overshoot"), value: formatBytes(run.overshootBytes) },
      ]}
    />
  )
}

export function DeletePlanTotals({ run, canRefill = false }: { run: DeletePlanRun; canRefill?: boolean }) {
  const { t } = useTranslation("instances")

  return (
    <div className="space-y-3">
      <DeletePlanTotalsGrid run={run} />

      {!run.targetReached && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-warning/20 bg-warning/10 p-3 text-sm text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            {canRefill
              ? t("preferences.deletePlanPreview.belowTarget", { shortfall: formatBytes(run.shortfallBytes) })
              : t("preferences.deletePlanPreview.targetNotReached")}
          </p>
        </div>
      )}
    </div>
  )
}

function keyLabel(key: KeyRule, t: TFunction, tAutomations: TFunction): string {
  const direction = key.direction === "ASC"
    ? t("preferences.deletePlanWizard.directionAsc")
    : t("preferences.deletePlanWizard.directionDesc")
  return `${getFieldLabel(key.field, tAutomations)} ${direction}`
}

export function DeletePlanChainSummary({ keys }: { keys: KeyRule[] }) {
  const { t } = useTranslation("instances")
  const { t: tAutomations } = useTranslation("automations")
  const enabled = keys.filter((key) => key.enabled)

  if (enabled.length === 0) {
    return null
  }

  return (
    <p className="text-xs text-muted-foreground">
      {t("preferences.deletePlanPreview.ranking")}:{" "}
      {enabled.map((key) => keyLabel(key, t, tAutomations)).join(" · ")}
    </p>
  )
}

export function DeletePlanConfiguration({ keys, removeDeadGroups }: { keys: KeyRule[]; removeDeadGroups: boolean }) {
  const { t } = useTranslation("instances")
  const { t: tAutomations } = useTranslation("automations")

  const chain = keys.length === 0
    ? t("preferences.deletePlanHistory.noKeys")
    : keys
      .map((key) => {
        const label = keyLabel(key, t, tAutomations)
        return key.enabled ? label : t("preferences.deletePlanHistory.disabledKey", { key: label })
      })
      .join(" · ")

  return (
    <div className="space-y-1 rounded-lg border p-3 text-xs text-muted-foreground">
      <p>
        {t("preferences.deletePlanWizard.keysTitle")}:{" "}
        {chain}
      </p>
      <p>
        {t("preferences.deletePlanWizard.removeDeadGroups")}:{" "}
        {removeDeadGroups ? t("preferences.deletePlanHistory.enabled") : t("preferences.deletePlanHistory.disabled")}
      </p>
    </div>
  )
}

interface DeletePlanGroupsTableProps {
  groups: DeletePlanRow[]

  selectable?: boolean
  disabled?: boolean
  onToggle?: (row: DeletePlanRow) => void
}

export function DeletePlanGroupsTable({ groups, selectable, disabled, onToggle }: DeletePlanGroupsTableProps) {
  const { t } = useTranslation("instances")
  const { t: tTorrents } = useTranslation("torrents")
  const { t: tAutomations } = useTranslation("automations")
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const columnCount = selectable ? 6 : 5

  const toggle = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  if (groups.length === 0) {
    return <p className="p-6 text-center text-sm text-muted-foreground">{t("preferences.deletePlanPreview.noGroups")}</p>
  }

  return (
    <Table stickyHeader containerClassName="max-h-[40vh]" className="min-w-[560px]">
      <TableHeader>
        <TableRow className="border-b">
          <TableHead className="w-8 p-2" />
          {selectable && <TableHead className="w-8 p-2" />}
          <TableHead className="text-left p-2 font-medium">{t("preferences.deletePlanPreview.contentPath")}</TableHead>
          <TableHead className="text-right p-2 font-medium">{t("preferences.deletePlanPreview.size")}</TableHead>
          <TableHead className="text-right p-2 font-medium">{t("preferences.deletePlanPreview.membersColumn")}</TableHead>
          <TableHead className="text-left p-2 font-medium">{t("preferences.deletePlanPreview.decidingKey")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((group) => {
          const isExpanded = expanded.has(group.id)
          return (
            <Fragment key={group.id}>
              <TableRow className={`border-b last:border-0 hover:bg-muted/30 ${group.included ? "" : "opacity-60"}`}>
                <TableCell className="p-2">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-label={t("preferences.deletePlanPreview.membersColumn")}
                    onClick={() => toggle(group.id)}
                    className="flex size-5 items-center justify-center rounded hover:bg-muted"
                  >
                    <ChevronRight className={`size-3.5 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                  </button>
                </TableCell>
                {selectable && (
                  <TableCell className="p-2">
                    <Checkbox
                      checked={group.included}
                      disabled={disabled}
                      onCheckedChange={() => onToggle?.(group)}
                      aria-label={t("preferences.deletePlanPreview.untickGroup")}
                    />
                  </TableCell>
                )}
                <TableCell className="p-2 max-w-0 w-full">
                  <PathCell path={group.contentPath} />
                </TableCell>
                <TableCell className="p-2 text-right font-mono whitespace-nowrap">{formatBytes(group.sizeBytes)}</TableCell>
                <TableCell className="p-2 text-right text-muted-foreground whitespace-nowrap">{group.memberCount}</TableCell>
                <TableCell className="p-2 text-muted-foreground whitespace-nowrap">
                  {group.decidingKey ? getFieldLabel(group.decidingKey, tAutomations) : ""}
                </TableCell>
              </TableRow>
              {isExpanded && (
                <TableRow className="border-b last:border-0">
                  <TableCell colSpan={columnCount} className="bg-muted/20 p-0">
                    <Table className="text-xs">
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-left p-2 font-medium text-muted-foreground">{t("preferences.deletePlanPreview.memberName")}</TableHead>
                          <TableHead className="text-right p-2 font-medium text-muted-foreground">{t("preferences.deletePlanPreview.size")}</TableHead>
                          <TableHead className="text-left p-2 font-medium text-muted-foreground">{t("preferences.deletePlanPreview.memberState")}</TableHead>
                          <TableHead className="text-right p-2 font-medium text-muted-foreground">{t("preferences.deletePlanPreview.memberProgress")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {group.members.map((member) => (
                          <TableRow key={member.hash}>
                            <TableCell className="p-2 break-all">{member.name}</TableCell>
                            <TableCell className="p-2 text-right font-mono whitespace-nowrap">{formatBytes(member.sizeBytes)}</TableCell>
                            <TableCell className="p-2">{getStateLabel(member.state, tTorrents)}</TableCell>
                            <TableCell className="p-2 text-right font-mono whitespace-nowrap">{`${Math.round(member.progress * 100)}%`}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableCell>
                </TableRow>
              )}
            </Fragment>
          )
        })}
      </TableBody>
    </Table>
  )
}

export function DeletePlanExcludedTable({ groups }: { groups: DeletePlanRow[] }) {
  const { t } = useTranslation("instances")

  return (
    <Table stickyHeader containerClassName="max-h-[30vh]" className="min-w-[560px]">
      <TableHeader>
        <TableRow className="border-b">
          <TableHead className="text-left p-2 font-medium">{t("preferences.deletePlanPreview.contentPath")}</TableHead>
          <TableHead className="text-right p-2 font-medium">{t("preferences.deletePlanPreview.size")}</TableHead>
          <TableHead className="text-left p-2 font-medium">{t("preferences.deletePlanPreview.reason")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((group) => (
          <TableRow key={group.id} className="border-b last:border-0">
            <TableCell className="p-2 max-w-0 w-full">
              <PathCell path={group.contentPath} />
            </TableCell>
            <TableCell className="p-2 text-right font-mono whitespace-nowrap">{formatBytes(group.sizeBytes)}</TableCell>
            <TableCell className="p-2 text-muted-foreground">
              {t([deletePlanExcludeReasonKey(group.excludeReason), "preferences.deletePlan.excludeReasons.unknown"])}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
