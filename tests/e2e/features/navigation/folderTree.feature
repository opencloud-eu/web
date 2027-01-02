Feature: Folder tree in the sidebar navigation
  As a user
  I want to see and use the folder structure of my spaces in the sidebar navigation
  So that I can navigate, move and delete resources without opening the target folder first

  Background:
    Given "Admin" creates following user using API
      | id    |
      | Alice |
    And "Admin" assigns following role to the users using API
      | id    | role        |
      | Alice | Space Admin |
    And "Alice" creates the project space using API "mySpace"


  Scenario: the folder tree shows the folder structure and follows the navigation
    Given "Alice" creates the following folders in personal space using API
      | name                       |
      | Documents/Projects/2026/Q1 |
      | Documents/Projects/2025    |
      | Photos                     |
      | Folder 10                  |
      | Folder 2                   |
    And "Alice" creates the following files into personal space using API
      | pathToFile          | content      |
      | notes.txt           | some content |
      | Documents/readme.md | some content |
    And "Alice" logs in
    # folders only, sorted by name
    Then "Alice" should see the following folders below "Personal" in the folder tree
      | folder    |
      | Documents |
      | Folder 2  |
      | Folder 10 |
      | Photos    |
    And "Alice" should see the following folder in the folder tree
      | folder                             |
      | Personal/Documents/Projects/2026/Q1 |
    And "Alice" should not see the following folders in the folder tree
      | folder                       |
      | Personal/notes.txt           |
      | Personal/Documents/readme.md |
    # the tree reveals a folder opened in the files list, also below collapsed folders
    When "Alice" collapses the folder "Personal/Documents" in the folder tree
    And "Alice" opens folder "Documents/Projects/2026"
    Then "Alice" should see the folder "Personal/Documents/Projects/2026" as the current location in the folder tree
    And "Alice" opens the folder "Personal/Photos" using the folder tree
    And "Alice" logs out


  Scenario: the folder tree follows changes made in the files list
    Given "Alice" creates the following folders in personal space using API
      | name    |
      | Archive |
      | Old     |
      | Work    |
    And "Alice" logs in
    Then "Alice" should see the following folders below "Personal" in the folder tree
      | folder  |
      | Archive |
      | Old     |
      | Work    |
    When "Alice" changes the following resources in the files list
      | action        | resource | to            |
      | create folder | Fresh    |               |
      | rename        | Old      | Renamed       |
      | move          | Archive  | Personal/Work |
    Then "Alice" should see the following folders below "Personal" in the folder tree
      | folder  |
      | Fresh   |
      | Renamed |
      | Work    |
    And "Alice" should see the following folder in the folder tree
      | folder                |
      | Personal/Work/Archive |
    When "Alice" changes the following resources in the files list
      | action        | resource     | to |
      | delete        | Fresh        |    |
      | create folder | Work/Reports |    |
    Then "Alice" should not see the following folder in the folder tree
      | folder         |
      | Personal/Fresh |
    And "Alice" should see the following folders below "Personal/Work" in the folder tree
      | folder  |
      | Archive |
      | Reports |
    And "Alice" logs out


  Scenario: move files and folders within a folder structure using the folder tree
    Given "Alice" creates the following folders in personal space using API
      | name              |
      | Archive           |
      | Work/Reports/2025 |
      | Work/Drafts       |
    And "Alice" creates the following files into personal space using API
      | pathToFile            | content      |
      | todo.txt              | some content |
      | plan.txt              | some content |
      | budget.txt            | some content |
      | Work/Drafts/draft.txt | some content |
    And "Alice" logs in
    # the tree is collapsed, the drag rests on each folder on the way until it expands
    When "Alice" drags the resource "budget.txt" from the files list to the collapsed folder "Personal/Work/Reports/2025" of the folder tree
    And "Alice" drags the following resources at once from the files list to "Personal/Work" using drag-drop
      | resource |
      | todo.txt |
      | plan.txt |
    And "Alice" drags the following resources from the folder tree using drag-drop
      | resource              | to               |
      | Personal/Work/Reports | Personal/Archive |
      | Personal/Work/Drafts  | Personal         |
    # moved folders keep their subfolders
    Then "Alice" should see the following folders in the folder tree
      | folder                        |
      | Personal/Archive/Reports/2025 |
      | Personal/Drafts               |
    And "Alice" should not see the following folders in the folder tree
      | folder                |
      | Personal/Work/Reports |
      | Personal/Work/Drafts  |
    And "Alice" should see the following folders below "Personal" in the folder tree
      | folder  |
      | Archive |
      | Drafts  |
      | Work    |
    When "Alice" opens the folder "Personal/Work" using the folder tree
    Then following resources should be displayed in the files list for user "Alice"
      | resource |
      | todo.txt |
      | plan.txt |
    When "Alice" opens the folder "Personal/Drafts" using the folder tree
    Then following resource should be displayed in the files list for user "Alice"
      | resource  |
      | draft.txt |
    When "Alice" opens the folder "Personal/Archive/Reports/2025" using the folder tree
    Then following resource should be displayed in the files list for user "Alice"
      | resource   |
      | budget.txt |
    And "Alice" logs out


  Scenario: undo a move made in the folder tree
    Given "Alice" creates the following folders in personal space using API
      | name         |
      | Archive      |
      | Work/Reports |
    And "Alice" logs in
    When "Alice" drags the following resource from the folder tree using drag-drop
      | resource      | to               |
      | Personal/Work | Personal/Archive |
    Then "Alice" should see the following folder in the folder tree
      | folder                        |
      | Personal/Archive/Work/Reports |
    When "Alice" undoes the move using the notification
    Then "Alice" should see the following folder in the folder tree
      | folder                |
      | Personal/Work/Reports |
    And "Alice" should not see the following folder in the folder tree
      | folder                |
      | Personal/Archive/Work |
    # the open folder follows when a folder above it gets moved and moved back
    When "Alice" opens the folder "Personal/Work/Reports" using the folder tree
    And "Alice" drags the following resource from the folder tree using drag-drop
      | resource      | to               |
      | Personal/Work | Personal/Archive |
    Then "Alice" should see the folder "Personal/Archive/Work/Reports" as the current location in the folder tree
    When "Alice" undoes the move using the notification
    Then "Alice" should see the folder "Personal/Work/Reports" as the current location in the folder tree
    And "Alice" logs out


  Scenario: upload files and folders by dropping them onto the folder tree
    Given "Alice" creates the following folders in personal space using API
      | name    |
      | Uploads |
    And "Alice" logs in
    When "Alice" drops the following resources onto the folder tree
      | resource  | to               |
      | lorem.txt | Personal/Uploads |
      | PARENT    | Personal/Uploads |
    Then "Alice" should see the following folder in the folder tree
      | folder                         |
      | Personal/Uploads/PARENT/CHILD |
    When "Alice" opens the folder "Personal/Uploads" using the folder tree
    Then following resources should be displayed in the files list for user "Alice"
      | resource  |
      | lorem.txt |
      | PARENT    |
    And "Alice" logs out


  Scenario: move files and folders within a project space using the folder tree
    Given "Alice" creates the following folders in space "mySpace" using API
      | name      |
      | drafts    |
      | published |
    And "Alice" creates the following file in space "mySpace" using API
      | name      | content      |
      | notes.txt | some content |
    And "Alice" logs in
    When "Alice" navigates to the project space "mySpace"
    And "Alice" drags the following resource from the files list using drag-drop
      | resource  | to                       |
      | notes.txt | Spaces/mySpace/published |
    And "Alice" drags the following resource from the folder tree using drag-drop
      | resource              | to                       |
      | Spaces/mySpace/drafts | Spaces/mySpace/published |
    Then "Alice" should see the following folder in the folder tree
      | folder                          |
      | Spaces/mySpace/published/drafts |
    And "Alice" should not see the following folder in the folder tree
      | folder                |
      | Spaces/mySpace/drafts |
    When "Alice" opens the folder "Spaces/mySpace/published" using the folder tree
    Then following resources should be displayed in the files list for user "Alice"
      | resource  |
      | notes.txt |
      | drafts    |
    And "Alice" logs out


  Scenario: move files and folders into another space using the folder tree
    Given "Alice" creates the following folders in personal space using API
      | name   |
      | drafts |
    And "Alice" creates the following files into personal space using API
      | pathToFile | content      |
      | notes.txt  | some content |
    And "Alice" logs in
    When "Alice" drags the following resource from the files list using drag-drop
      | resource  | to             |
      | notes.txt | Spaces/mySpace |
    And "Alice" drags the following resource from the folder tree using drag-drop
      | resource        | to             |
      | Personal/drafts | Spaces/mySpace |
    Then "Alice" should see the following folder in the folder tree
      | folder                |
      | Spaces/mySpace/drafts |
    And "Alice" should not see the following folder in the folder tree
      | folder          |
      | Personal/drafts |
    And following resources should not be displayed in the files list for user "Alice"
      | resource  |
      | notes.txt |
      | drafts    |
    When "Alice" opens the folder "Spaces/mySpace" using the folder tree
    Then following resources should be displayed in the files list for user "Alice"
      | resource  |
      | notes.txt |
      | drafts    |
    And "Alice" logs out


  Scenario: long names of folders and spaces get truncated in the folder tree
    Given "Alice" creates the following folders in personal space using API
      | name                                                                                                                                                                                       |
      | A folder with a very long name that does not fit into the sidebar/Another folder with a long name/A third folder with a long name/A fourth folder with a long name/A fifth folder with a long name |
    And "Alice" creates the project space using API "A project space with a very long name that does not fit into the sidebar"
    And "Alice" logs in
    Then "Alice" should see the following folders of the folder tree truncated within the sidebar
      | folder                                                                                                                                                                                                  |
      | Personal/A folder with a very long name that does not fit into the sidebar                                                                                                                              |
      | Personal/A folder with a very long name that does not fit into the sidebar/Another folder with a long name                                                                                              |
      | Personal/A folder with a very long name that does not fit into the sidebar/Another folder with a long name/A third folder with a long name                                                              |
      | Personal/A folder with a very long name that does not fit into the sidebar/Another folder with a long name/A third folder with a long name/A fourth folder with a long name                              |
      | Personal/A folder with a very long name that does not fit into the sidebar/Another folder with a long name/A third folder with a long name/A fourth folder with a long name/A fifth folder with a long name |
      | Spaces/A project space with a very long name that does not fit into the sidebar                                                                                                                         |
    And "Alice" logs out


  Scenario: folders of the folder tree refuse drops they can't take
    Given "Alice" creates the following folders in personal space using API
      | name       |
      | PARENT/sub |
    And "Alice" creates the following files into personal space using API
      | pathToFile      | content      |
      | PARENT/file.txt | some content |
    And "Alice" logs in
    When "Alice" opens folder "PARENT"
    Then "Alice" should not be able to drag the following resources from the files list using drag-drop
      | resource | to              | message                              |
      | file.txt | Personal/PARENT | The items are already in this folder |
    And "Alice" should not be able to drag the following resources from the folder tree using drag-drop
      | resource        | to                  | message                             |
      | Personal/PARENT | Personal/PARENT/sub | A folder can't be moved into itself |
    And "Alice" logs out


  Scenario: move resources to the trash using drag-drop
    Given "Alice" creates the following folders in personal space using API
      | name           |
      | folderToDelete |
    And "Alice" creates the following files into personal space using API
      | pathToFile       | content      |
      | fileToDelete.txt | some content |
    And "Alice" logs in
    When "Alice" drags the following resources from the folder tree using drag-drop
      | resource                | to            |
      | Personal/folderToDelete | Deleted files |
    And "Alice" drags the following resources from the files list using drag-drop
      | resource         | to            |
      | fileToDelete.txt | Deleted files |
    Then "Alice" should not see the following folder in the folder tree
      | folder                  |
      | Personal/folderToDelete |
    And following resources should not be displayed in the files list for user "Alice"
      | resource         |
      | folderToDelete   |
      | fileToDelete.txt |
    When "Alice" navigates to the trashbin
    And "Alice" opens trashbin of the personal space
    Then following resources should be displayed in the trashbin for user "Alice"
      | resource         |
      | folderToDelete   |
      | fileToDelete.txt |
    And "Alice" logs out
