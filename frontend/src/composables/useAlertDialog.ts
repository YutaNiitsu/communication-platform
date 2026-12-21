import { ref } from "vue"

export type AlertType = "info" | "confirm" | "warn" | "error"

const visible = ref(false)
const title = ref("")
const message = ref("")
const type = ref<AlertType>("info")

interface Request {
  kind: AlertType
  heading: string
  body: string
  resolve: (accepted: boolean) => void
}

const queue: Request[] = []
let current: Request | undefined
const fallback = { info: "お知らせ", confirm: "確認", warn: "注意", error: "エラー" }

function next() {
  if (current) return
  current = queue.shift()
  if (!current) {
    visible.value = false
    return
  }
  type.value = current.kind
  title.value = current.heading.trim() || fallback[current.kind]
  message.value = current.body.trim() || "詳細情報がありません。"
  visible.value = true
}

function request(kind: AlertType) {
  return (heading: string, body: string) => new Promise<boolean>(resolve => {
    queue.push({ kind, heading, body, resolve })
    next()
  })
}

function finish(accepted: boolean) {
  if (!current) return
  current.resolve(accepted)
  current = undefined
  next()
}

export function useAlertDialog() {
  return {
    visible, title, message, type,
    confirm: () => finish(true),
    cancel: () => finish(false),
    showInfo: request("info"),
    showConfirm: request("confirm"),
    showWarn: request("warn"),
    showError: request("error")
  }
}
