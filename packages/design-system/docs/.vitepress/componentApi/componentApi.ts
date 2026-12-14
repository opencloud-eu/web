import { searchForWorkspaceRoot } from 'vite'
import fs from 'fs'
import path from 'path'
import * as ts from 'typescript'
import { ComponentApi, Emit, Prop, Slot, TypeParameter } from './types'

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

function getTypeParameterDescriptions(props: ts.InterfaceDeclaration | undefined) {
  const descriptions: Record<string, string> = {}
  if (!props) {
    return descriptions
  }
  ts.getAllJSDocTags(props, ts.isJSDocTemplateTag).forEach((tag) => {
    tag.typeParameters.forEach((parameter) => {
      descriptions[parameter.name.text] = ts.getTextOfJSDocComment(tag.comment) || ''
    })
  })
  return descriptions
}

function getTypeParameters(
  componentSource: string,
  props: ts.InterfaceDeclaration | undefined
): TypeParameter[] {
  const generic = /<script\b[^>]*\bgeneric="([^"]*)"/.exec(componentSource)?.[1]
  if (!generic) {
    return []
  }

  const [declaration] = ts.createSourceFile(
    'generic.ts',
    `type Generic<${generic}> = unknown`,
    ts.ScriptTarget.ESNext,
    true
  ).statements
  if (!ts.isTypeAliasDeclaration(declaration)) {
    return []
  }

  const descriptions = getTypeParameterDescriptions(props)
  return (declaration.typeParameters ?? []).map((parameter) => ({
    name: parameter.name.text,
    constraint: parameter.constraint?.getText() || '',
    default: parameter.default?.getText() || '',
    description: descriptions[parameter.name.text] || ''
  }))
}

// `M & boolean` is how a prop keeps its runtime type while its value sets a type parameter
function getPropType(type: ts.TypeNode | undefined, typeParameters: TypeParameter[]) {
  if (!type) {
    return ''
  }
  if (!ts.isIntersectionTypeNode(type) || type.types.length !== 2) {
    return type.getText()
  }

  const [first, second] = type.types.map((part) => part.getText())
  const isSetByProp = typeParameters.some((p) => p.name === first && p.constraint === second)
  return isSetByProp ? second : type.getText()
}

function getProps(node: ts.InterfaceDeclaration, typeParameters: TypeParameter[]): Prop[] {
  return node.members.filter(ts.isPropertySignature).map((member) => ({
    name: member.name.getText() || '',
    required: member.questionToken === undefined,
    description: getDocBlockByType(member, 'docs'),
    default: getDocBlockByType(member, 'default'),
    type: getPropType(member.type, typeParameters)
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

  const typeParameters = getTypeParameters(componentSource, interfaces.Props)
  return {
    typeParameters,
    props: interfaces.Props ? getProps(interfaces.Props, typeParameters) : [],
    emits: interfaces.Emits ? getEmits(interfaces.Emits) : [],
    slots: interfaces.Slots ? getSlots(interfaces.Slots) : []
  }
}
