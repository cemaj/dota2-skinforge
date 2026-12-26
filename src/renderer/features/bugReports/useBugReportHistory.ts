import { useCallback, useState } from 'react'
import type { TrackedBugReportItem } from '../../../shared/ipc/bugReportPayloads.types'
import { BUG_REPORT_LIMITS } from '../../../shared/bugReports'
import i18n from '../../i18n'
import type { Screenshot } from './useBugReportDraft'

export function useBugReportHistory(setBusyImage: (busy: boolean) => void) {
  const [reports, setReports] = useState<TrackedBugReportItem[]>([])
  const [loadingReports, setLoadingReports] = useState(false)
  const [reportsOffline, setReportsOffline] = useState(false)
  const [selectedIssue, setSelectedIssue] = useState<number | null>(null)
  const [replyText, setReplyText] = useState('')
  const [replyScreenshot, setReplyScreenshot] = useState<Screenshot | null>(null)
  const [sendingReply, setSendingReply] = useState(false)
  const [replyError, setReplyError] = useState<string | null>(null)
  const loadReports = useCallback(async () => {
    setLoadingReports(true)
    try {
      const res = await window.skinforge.listBugReports()
      setReports(res.reports)
      setReportsOffline(Boolean(res.offline))
    } catch {
      setReportsOffline(true)
    } finally {
      setLoadingReports(false)
    }
  }, [])
  const handlePickReplyImage = async () => {
    setBusyImage(true)
    setReplyError(null)
    try {
      const res = await window.skinforge.pickBugScreenshot()
      if (res.ok && res.mime && res.dataBase64)
        setReplyScreenshot({ mime: res.mime, dataBase64: res.dataBase64, sizeBytes: res.sizeBytes ?? 0 })
      else if (!res.canceled) setReplyError(res.error ?? i18n.t('bugReport.errors.attachImage'))
    } catch (e) {
      setReplyError(e instanceof Error ? e.message : i18n.t('bugReport.errors.attachImage'))
    } finally {
      setBusyImage(false)
    }
  }

  const handleSendReply = async (issueNumber: number) => {
    if (sendingReply || replyText.trim().length < BUG_REPORT_LIMITS.commentMin) return
    setSendingReply(true)
    setReplyError(null)
    try {
      const res = await window.skinforge.commentOnBugReport({
        issueNumber,
        message: replyText,
        screenshot: replyScreenshot ? { mime: replyScreenshot.mime, dataBase64: replyScreenshot.dataBase64 } : undefined
      })
      if (res.ok && res.comment) {
        const added = res.comment
        setReports((prev) => prev.map((r) => (r.issueNumber === issueNumber ? { ...r, comments: [...r.comments, added] } : r)))
        setReplyText('')
        setReplyScreenshot(null)
      } else {
        setReplyError(res.error ?? i18n.t('bugReport.errors.postUpdate'))
      }
    } catch (e) {
      setReplyError(e instanceof Error ? e.message : i18n.t('bugReport.errors.postUpdate'))
    } finally {
      setSendingReply(false)
    }
  }

  const selectedReport = selectedIssue !== null ? (reports.find((r) => r.issueNumber === selectedIssue) ?? null) : null

  function selectReport(issueNumber: number | null) {
    setSelectedIssue(issueNumber)
    setReplyText('')
    setReplyScreenshot(null)
    setReplyError(null)
  }

  return {
    reports,
    loadingReports,
    reportsOffline,
    selectedReport,
    selectReport,
    loadReports,
    replyText,
    setReplyText,
    replyScreenshot,
    setReplyScreenshot,
    sendingReply,
    replyError,
    handlePickReplyImage,
    handleSendReply
  }
}
