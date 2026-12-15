// src/composables/useComposerMenu.ts

import { ref } from "vue"
import type { Router } from "vue-router"

export function useComposerMenu(
  router: Router,
  fileInputRef: {
    value: HTMLInputElement | null
  }
) {

  const showPlusMenu =
    ref(false)

  const showTemplateDropdown =
    ref(false)

  const activePlusItem =
    ref<
      "file"
      | "template"
      | null
    >(null)

  function togglePlusMenu() {

    showPlusMenu.value =
      !showPlusMenu.value

  }

  function toggleTemplateDropdown() {

    showTemplateDropdown.value =
      !showTemplateDropdown.value

  }

  function selectPlusItem(
    type:
      | "file"
      | "template"
  ) {

    activePlusItem.value =
      type

    if (
      type === "file"
    ) {

      fileInputRef.value
        ?.click()

    }

    if (
      type === "template"
    ) {

      toggleTemplateDropdown()

    }

    showPlusMenu.value =
      false

  }

  function closeMenus() {

    showPlusMenu.value =
      false

    showTemplateDropdown.value =
      false

    activePlusItem.value =
      null

  }

  function goTemplateManagement() {

    closeMenus()

    router.push(
      "/templates"
    )

  }

  return {

    showPlusMenu,

    showTemplateDropdown,

    activePlusItem,

    togglePlusMenu,

    toggleTemplateDropdown,

    selectPlusItem,

    goTemplateManagement,

    closeMenus

  }

}