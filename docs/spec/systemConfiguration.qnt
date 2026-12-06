// The system configuration: the settings of the deployment that apply to every tenant and are read when the process
// starts, here the resolution mode that decides how a request's tenant is selected. This is not configuration.qnt's
// tenant configuration, which is one tenant's file and changes while the system runs. System settings are chosen at
// startup and never change.
//
// A consumer reads `settings` inside its own step. There is no `read` operation and no `answer`.
//
// Assumes: the settings are valid: a resolution mode is HostMode or StaticMode of one of `Aliases`. Invalid process
// settings prevent startup and are out of the model. Hosts are abstract: no BASE_HOSTNAME value and no directory path.
// Guarantees: `settings` is always one of ValidSettings and never changes after init. The module never deadlocks: its
// `step` stutters. A consumer keeps the settings as they are with `unchanged` in its own steps.
//
// systemSettings is parameterised by the aliases a static mode may name. The `systemConfiguration` module at the end
// instantiates it to check this model on its own.
//
// Covers: the resolution mode chosen at startup, and that it stays fixed.
// Leaves out: the base hostname and tenant directory values, invalid settings, a restart with other settings, and any
// consumer.
// Cites: no requirement. Every property is technical.
module systemSettings {
  import tenant.* from "./shared/tenant"

  // The tenant aliases a static mode may name.
  const Aliases: Set[Alias]

  // How a request's tenant is selected: from the request's host, or always the one alias.
  type ResolutionMode =
    | HostMode
    | StaticMode(Alias)

  // The system settings; a record so later iterations can add fields.
  type Settings = { mode: ResolutionMode }

  // Every valid setting: host mode, or static mode with any one alias.
  val ValidSettings: Set[Settings] =
    Set({ mode: HostMode }).union(Aliases.map(a => { mode: StaticMode(a) }))

  // The settings in effect.
  var settings: Settings
  // Bookkeeping, read only by properties: the settings chosen at init.
  var settingsAtInit: Settings

  // Starts with the given settings. Tests call this with fixed values.
  action initWith(s: Settings): bool = all {
    settings' = s,
    settingsAtInit' = s,
  }

  // Starts with any valid settings.
  action init = {
    nondet s = ValidSettings.oneOf()
    initWith(s)
  }

  // Keeps every variable as it is; consumers use it in their own steps.
  action unchanged = all {
    settings' = settings,
    settingsAtInit' = settingsAtInit,
  }

  // The settings are frozen, so the only step is a stutter.
  action step = unchanged

  // technical: the settings are valid.
  invariant settingsValid = ValidSettings.contains(settings)

  // technical: the settings never change after init.
  invariant settingsNeverChange = settings == settingsAtInit

  // Static mode keeps its alias.
  run staticModeTest =
    initWith({ mode: StaticMode("springfield") })
      .then(step)
      .expect(settings == { mode: StaticMode("springfield") })

  // Host mode stays host mode.
  run hostModeTest =
    initWith({ mode: HostMode })
      .then(step)
      .then(step)
      .expect(settings == { mode: HostMode })
}

// The system configuration checked on its own, over two aliases.
module systemConfiguration {
  import systemSettings(Aliases = Set("springfield", "shelbyville")).* from "./systemConfiguration"
}
