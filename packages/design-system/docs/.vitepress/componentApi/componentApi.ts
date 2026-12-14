import { searchForWorkspaceRoot } from 'vite'
import fs from 'fs'
import path from 'path'
import * as ts from 'typescript'
import { ComponentApi, Emit, Prop, Slot } from './types'

const projectRootDir = searchForWorkspaceRoot(process.cwd())
const componentsDir = path.resolve(projectRootDir, 'packages/design-system/src/components')

function getAllVueFiles(dir: string) {
  let results: string[] = []
  fs.readdirSync(dir).forEach((file) => {
    const filePath = path.join(dir, file)
    if (fs.statSync(filePath)?.isDirectory()) {
      results = results.concat(getAllVueFiles(filePath))
    } else if (file.endsWith('.vue')) {
      results.push(filePath)
    }
  })
  return results
}

function getDocBlockByType(member: ts.Node, type: string) {
  const nodes = ts.getAllJSDocTags(member, (tag): tag is ts.JSDocTag => {
    return tag.tagName.getText() === type
  })
  return nodes.map((tag) => tag.comment).join(' ')
}

function getProps(node: ts.InterfaceDeclaration): Prop[] {
  return node.members.filter(ts.isPropertySignature).map((member) => ({
    name: member.name.getText() || '',
    required: member.questionToken === undefined,
    description: getDocBlockByType(member, 'docs'),
    default: getDocBlockByType(member, 'default'),
    type: member.type?.getText() || ''
  }))
}

function getEmits(node: ts.InterfaceDeclaration): Emit[] {
  const emits: Emit[] = []
  node.members.forEach((member) => {
    if (!ts.isCallSignatureDeclaration(member) || member.parameters.length === 0) {
      return
    }
    const { type } = member.parameters[0]
    if (type && ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal)) {
      emits.push({
        name: type.literal.text,
        description: getDocBlockByType(member, 'docs'),
        type: member.getText()
      })
    }
  })
  return emits
}

function getSlots(node: ts.InterfaceDeclaration): Slot[] {
  return node.members.filter(ts.isPropertySignature).map((member) => ({
    name: member.name.getText() || '',
    description: getDocBlockByType(member, 'docs'),
    type: member.type?.getText() || ''
  }))
}

export function getComponentFile(componentName: string) {
  return getAllVueFiles(componentsDir).find((file) => path.basename(file, '.vue') === componentName)
}

export function getComponentApi(filePath: string): ComponentApi {
  const componentSource = fs.readFileSync(filePath, 'utf8')
  const sourceFile = ts.createSourceFile('temp.ts', componentSource, ts.ScriptTarget.ESNext, true)

  const interfaces: Record<string, ts.InterfaceDeclaration> = {}
  sourceFile.forEachChild((node) => {
    if (ts.isInterfaceDeclaration(node)) {
      interfaces[node.name.text] = node
    }
  })

  return {
    props: interfaces.Props ? getProps(interfaces.Props) : [],
    emits: interfaces.Emits ? getEmits(interfaces.Emits) : [],
    slots: interfaces.Slots ? getSlots(interfaces.Slots) : []
  }
}
