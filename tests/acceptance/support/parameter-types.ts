// The step vocabulary, held as closed sets: a step that names anything else matches no definition.

import { defineParameterType } from "@cucumber/cucumber"

import { type ServiceName, serviceNames } from "./services.ts"

defineParameterType({
  name: "service",
  regexp: new RegExp(serviceNames.join("|")),
  transformer: (name: string) => name as ServiceName
})
