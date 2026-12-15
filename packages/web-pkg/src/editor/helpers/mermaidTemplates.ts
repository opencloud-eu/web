export type MermaidDiagramType =
  | 'flowchart'
  | 'sequence'
  | 'class'
  | 'state'
  | 'entity-relationship'
  | 'gantt'
  | 'pie'
  | 'journey'
  | 'mindmap'
  | 'timeline'

export const mermaidTemplates: Record<MermaidDiagramType, string> = {
  flowchart: `flowchart TD
    A[Start] --> B{Is it working?}
    B -->|Yes| C[Done]
    B -->|No| D[Fix it]
    D --> B`,
  sequence: `sequenceDiagram
    participant Alice
    participant Bob
    Alice->>Bob: Hello Bob, how are you?
    Bob-->>Alice: Fine, thanks!`,
  class: `classDiagram
    class Animal {
        +String name
        +eat()
    }
    class Dog {
        +bark()
    }
    Animal <|-- Dog`,
  state: `stateDiagram-v2
    [*] --> Draft
    Draft --> Review
    Review --> Draft
    Review --> Published
    Published --> [*]`,
  'entity-relationship': `erDiagram
    CUSTOMER ||--o{ ORDER : places
    ORDER ||--|{ LINE-ITEM : contains
    PRODUCT ||--o{ LINE-ITEM : "ordered in"`,
  gantt: `gantt
    title Project plan
    dateFormat YYYY-MM-DD
    section Planning
    Requirements :a1, 2026-01-05, 7d
    Design :after a1, 5d
    section Implementation
    Development :2026-01-19, 14d`,
  pie: `pie title Pets
    "Dogs" : 40
    "Cats" : 35
    "Birds" : 25`,
  journey: `journey
    title A working day
    section Morning
      Make coffee: 5: Me
      Read emails: 3: Me
    section Afternoon
      Meetings: 2: Me, Team`,
  mindmap: `mindmap
  root((Project))
    Goals
      Quality
      Speed
    Team
      Design
      Development`,
  timeline: `timeline
    title Release history
    2024 : First release
    2025 : Mobile apps
    2026 : Collaboration`
}
