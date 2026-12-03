export default [
  {
    id: 'com.github.opencloud-eu.web.files.navItems.personal',
    name: 'Personal',
    icon: 'folder',
    route: {
      name: 'files-personal',
      path: '/files/list/all'
    },
    active: true
  },
  {
    id: 'com.github.opencloud-eu.web.files.navItems.shares',
    name: 'Shares',
    icon: 'share-forward',
    route: {
      name: 'files-shared-with-me',
      path: '/files/list/shared-with-me'
    },
    active: false
  },
  {
    id: 'com.github.opencloud-eu.web.files.navItems.trash',
    name: 'Deleted files',
    icon: 'delete',
    route: {
      name: 'files-trashbin',
      path: '/files/list/trash-bin'
    },
    active: false
  }
]
