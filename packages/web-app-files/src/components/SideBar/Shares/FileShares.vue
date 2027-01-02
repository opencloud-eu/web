<template>
  <div id="oc-files-sharing-sidebar" class="relative">
    <invite-collaborator-form
      v-if="canShareWithUsers"
      key="new-collaborator"
      :label="$gettext('Share with people')"
      :contextual-helper="{
        isEnabled: helpersEnabled,
        data: inviteCollaboratorHelp
      }"
      class="mt-2"
    />
    <p v-else key="no-share-permissions-message" v-text="noSharePermsMessage" />
    <template v-if="hasSharees">
      <div id="files-collaborators-headline" class="flex items-center justify-between">
        <h3 class="font-semibold text-base my-0" v-text="sharedWithLabel" />
      </div>
      <custom-component-target
        :extension-point="fileSideBarSharesPanelSharedWithTopExtensionPoint"
      />
      <ul
        id="files-collaborators-list"
        class="oc-list"
        :class="{ 'mb-4': showSpaceMembers, 'mb-2': !showSpaceMembers }"
        :aria-label="$gettext('Share receivers')"
      >
        <li v-for="collaborator in paginatedCollaborators" :key="collaborator.id">
          <collaborator-list-item
            :share="collaborator"
            :modifiable="isShareModifiable(collaborator)"
            :removable="isShareRemovable(collaborator)"
            :shared-parent-route="getSharedParentRoute(collaborator)"
            @on-delete="deleteShareConfirmation"
          />
        </li>
        <custom-component-target
          :extension-point="fileSideBarSharesPanelSharedWithBottomExtensionPoint"
        />
      </ul>
      <oc-pagination-inline
        v-model:current-page="currentCollaboratorsPage"
        class="justify-center mb-2"
        :pages="totalCollaboratorsPages"
        :label="$gettext('Share receiver list pagination')"
        data-testid="collaborators-pagination"
      />
    </template>
    <template v-if="showSpaceMembers">
      <div class="flex items-center justify-between mt-2">
        <h3 class="font-semibold text-base my-2" v-text="spaceMemberLabel" />
      </div>
      <ul
        id="space-collaborators-list"
        class="oc-list oc-list-divider overflow-hidden m-0"
        :aria-label="spaceMemberLabel"
      >
        <li v-for="collaborator in paginatedSpaceMembers" :key="collaborator.id">
          <collaborator-list-item
            :share="collaborator"
            :modifiable="false"
            :is-space-share="true"
          />
        </li>
      </ul>
      <oc-pagination-inline
        v-model:current-page="currentSpaceMembersPage"
        class="justify-center mt-2"
        :pages="totalSpaceMembersPages"
        :label="$gettext('Space member list pagination')"
        data-testid="space-members-pagination"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  useGetMatchingSpace,
  useModals,
  useUserStore,
  useMessages,
  useSpacesStore,
  useConfigStore,
  useSharesStore,
  useResourcesStore,
  useCanShare,
  useCapabilityStore,
  CustomComponentTarget,
  useClientService,
  useLocalPagination,
  useRouter
} from '@opencloud-eu/web-pkg'
import { isLocationSharesActive } from '@opencloud-eu/web-pkg'
import { textUtils } from '../../../helpers/textUtils'
import { isShareSpaceResource, ShareTypes } from '@opencloud-eu/web-client'
import InviteCollaboratorForm from './Collaborators/InviteCollaborator/InviteCollaboratorForm.vue'
import CollaboratorListItem from './Collaborators/ListItem.vue'
import { useContextualHelpers } from '../../../composables/contextualHelpers'
import { computed, inject, Ref, unref } from 'vue'
import {
  isProjectSpaceResource,
  Resource,
  SpaceResource,
  CollaboratorShare
} from '@opencloud-eu/web-client'
import { getSharedAncestorRoute } from '@opencloud-eu/web-pkg'
import {
  fileSideBarSharesPanelSharedWithTopExtensionPoint,
  fileSideBarSharesPanelSharedWithBottomExtensionPoint
} from '../../../extensionPoints'
import { useGettext } from 'vue3-gettext'

const { $gettext } = useGettext()
const clientService = useClientService()
const userStore = useUserStore()
const { getMatchingSpace } = useGetMatchingSpace()
const { dispatchModal } = useModals()
const { canShare } = useCanShare()
const capabilityStore = useCapabilityStore()
const router = useRouter()
const { showMessage, showErrorMessage } = useMessages()
const { shareInviteCollaboratorHelp } = useContextualHelpers()

const resourcesStore = useResourcesStore()
const { removeResources, getAncestorById } = resourcesStore

const { getSpaceMembers } = useSpacesStore()

const configStore = useConfigStore()
const { options: configOptions } = storeToRefs(configStore)

const sharesStore = useSharesStore()
const { deleteShare } = sharesStore

const { user } = storeToRefs(userStore)

const resource = inject<Ref<Resource>>('resource')
const space = inject<Ref<SpaceResource>>('space')

const collaboratorShares = computed(() => {
  if (isProjectSpaceResource(unref(space))) {
    // filter out project space members, they are listed separately (see down below)
    return sharesStore.collaboratorShares.filter((c) => c.resourceId !== unref(space).id)
  }
  return sharesStore.collaboratorShares
})

const spaceMembers = computed(() => getSpaceMembers(unref(space)))

const matchingSpace = computed(() => {
  return getMatchingSpace(unref(resource))
})

const collaborators = computed(() => {
  const collaboratorsComparator = (c1: CollaboratorShare, c2: CollaboratorShare) => {
    // Sorted by: type, direct, display name, creation date
    const name1 = c1.sharedWith.displayName.toLowerCase().trim()
    const name2 = c2.sharedWith.displayName.toLowerCase().trim()
    const c1UserShare = ShareTypes.containsAnyValue(ShareTypes.individuals, [c1.shareType])
    const c2UserShare = ShareTypes.containsAnyValue(ShareTypes.individuals, [c2.shareType])
    const c1DirectShare = !c1.indirect
    const c2DirectShare = !c2.indirect

    if (c1UserShare === c2UserShare) {
      if (c1DirectShare === c2DirectShare) {
        return textUtils.naturalSortCompare(name1, name2)
      }

      return c1DirectShare ? -1 : 1
    }

    return c1UserShare ? -1 : 1
  }

  return unref(collaboratorShares).sort(collaboratorsComparator)
})

const inviteCollaboratorHelp = computed(() =>
  shareInviteCollaboratorHelp({
    configStore
  })
)

const helpersEnabled = computed(() => unref(configOptions).contextHelpers)
const sharedWithLabel = computed(() => $gettext('Shared with'))
const spaceMemberLabel = computed(() => $gettext('Space members'))
const hasSharees = computed(() => unref(collaborators).length > 0)

const {
  currentPage: currentCollaboratorsPage,
  totalPages: totalCollaboratorsPages,
  paginatedItems: paginatedCollaborators
} = useLocalPagination({ items: collaborators, perPage: 10, resetOn: resource })

const {
  currentPage: currentSpaceMembersPage,
  totalPages: totalSpaceMembersPages,
  paginatedItems: paginatedSpaceMembers
} = useLocalPagination({ items: spaceMembers, perPage: 10, resetOn: resource })

const canShareWithUsers = computed(() => {
  if (capabilityStore.sharingUserEnabled === false) {
    return false
  }
  return canShare({ resource: unref(resource), space: unref(space) })
})

const noSharePermsMessage = computed(() => {
  if (capabilityStore.sharingUserEnabled === false) {
    return $gettext('Sharing with people is disabled.')
  }
  const translatedFile = $gettext("You don't have permission to share this file.")
  const translatedFolder = $gettext("You don't have permission to share this folder.")
  return unref(resource).type === 'file' ? translatedFile : translatedFolder
})
const showSpaceMembers = computed(() => {
  return isProjectSpaceResource(unref(space)) && unref(resource).type !== 'space'
})

const deleteShareConfirmation = (collaboratorShare: CollaboratorShare) => {
  dispatchModal({
    title: $gettext('Remove share'),
    confirmText: $gettext('Remove'),
    message: $gettext('Are you sure you want to remove this share?'),
    hasInput: false,
    onConfirm: async () => {
      const lastShareId = unref(collaborators).length === 1 ? unref(collaborators)[0].id : undefined

      try {
        await deleteShare({
          clientService,
          space: unref(space),
          resource: unref(resource),
          collaboratorShare
        })

        showMessage({
          title: $gettext('Share was removed successfully')
        })
        if (lastShareId && isLocationSharesActive(router, 'files-shares-with-others')) {
          removeResources([{ id: lastShareId }] as Resource[])
        }
      } catch (error) {
        console.error(error)
        showErrorMessage({
          title:
            error?.response?.status === 423
              ? $gettext('Resource is temporarily locked, unable to manage share')
              : $gettext('Failed to remove share'),
          errors: [error]
        })
      }
    }
  })
}

const getSharedParentRoute = (collaborator: CollaboratorShare) => {
  if (!collaborator.indirect) {
    return null
  }
  const sharedAncestor = getAncestorById(collaborator.resourceId)
  if (!sharedAncestor) {
    return null
  }

  return getSharedAncestorRoute({
    sharedAncestor,
    matchingSpace: unref(space) || unref(matchingSpace)
  })
}

const isShareModifiable = (collaborator: CollaboratorShare) => {
  if (collaborator.indirect || collaborator.shareType === ShareTypes.remote.value) {
    return false
  }

  if (isProjectSpaceResource(unref(space)) || isShareSpaceResource(unref(space))) {
    return unref(space).canShare({ user: unref(user) })
  }

  return true
}

const isShareRemovable = (collaborator: CollaboratorShare) => {
  if (collaborator.indirect) {
    return false
  }

  if (isProjectSpaceResource(unref(space)) || isShareSpaceResource(unref(space))) {
    return unref(space).canShare({ user: unref(user) })
  }

  return true
}
</script>

<style scoped>
@reference '@opencloud-eu/design-system/tailwind';

@layer utilities {
  #files-collaborators-list > li {
    @apply pt-2;
  }
}
</style>
