// src/composables/useMentionPopup.ts

import { ref, type ComputedRef } from "vue"

export function useMentionPopup(
  allUsers: ComputedRef<any[]>,
  members: ComputedRef<any[]>
) {

  const hoveredUser =
    ref<any>(null)

  const popupPosition =
    ref({
      top: 0,
      left: 0
    })

  let hideTimeout:
    ReturnType<
      typeof setTimeout
    > | null = null

  function handleContentMouseOver(
    event: MouseEvent
  ) {

    const target = (
    event.target as HTMLElement
    ).closest(".mention-pill")

    if (!target) {
      return
    }

    if (hideTimeout) {
      clearTimeout(
        hideTimeout
      )
    }

    const username =
      target.getAttribute(
        "data-username"
      )

    if (!username) {
      return
    }

    const found =
      allUsers.value.find(
        u =>
          u.username ===
          username
      ) ??
      members.value.find(
        m =>
          m.username ===
          username
      )

    if (!found) {
      return
    }

    const rect =
      target.getBoundingClientRect()

    popupPosition.value = {
      top:
        rect.bottom +
        window.scrollY +
        4,

      left:
        rect.left +
        window.scrollX
    }

    hoveredUser.value =
      found
  }

  function handleContentMouseOut(
    event: MouseEvent
  ) {

    const relatedTarget =
      event.relatedTarget as HTMLElement

    if (
      relatedTarget &&
      (
        relatedTarget.closest(
          ".mention-profile-card"
        ) ||
        relatedTarget.closest(
          ".mention-pill"
        )
      )
    ) {
      return
    }

    hidePopup()
  }

  function cancelHidePopup() {

    if (hideTimeout) {

      clearTimeout(
        hideTimeout
      )
    }
  }

  function hidePopup() {

    if (hideTimeout) {

      clearTimeout(
        hideTimeout
      )
    }

    hideTimeout =
      setTimeout(() => {

        hoveredUser.value =
          null

      }, 200)
  }

  function closePopup() {

    hoveredUser.value =
      null

    if (hideTimeout) {

      clearTimeout(
        hideTimeout
      )
    }
  }

  return {

    hoveredUser,

    popupPosition,

    handleContentMouseOver,

    handleContentMouseOut,

    cancelHidePopup,

    hidePopup,

    closePopup
  }
}
