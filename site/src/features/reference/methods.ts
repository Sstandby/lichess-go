import methods from '../../../generated/methods.json'

export type Method = typeof methods[number]
export const services = [...new Set(methods.map(method => method.service))]
export const operations = new Set(methods.map(method => method.operation)).size

export function methodEntry(method: Method) {
  return {
    name: method.name,
    detail: method.endpoint,
    keywords: `${method.operation} ${method.scopes} ${method.response}`,
    href: `#api/${method.name}`,
  }
}

export { methods }
