const personalListeners = new Set()
const teamListeners = new Set()
const notificationListeners = new Set()

export function subscribePersonalDataChanged(listener) {
  personalListeners.add(listener)
  return () => {
    personalListeners.delete(listener)
  }
}

export function notifyPersonalDataChanged() {
  personalListeners.forEach((listener) => {
    try {
      listener()
    } catch {
      // Ignore individual listener errors
    }
  })
}

export function subscribeTeamDataChanged(listener) {
  teamListeners.add(listener)
  return () => {
    teamListeners.delete(listener)
  }
}

export function notifyTeamDataChanged() {
  teamListeners.forEach((listener) => {
    try {
      listener()
    } catch {
      // Ignore individual listener errors
    }
  })
}

export function subscribeNotificationsChanged(listener) {
  notificationListeners.add(listener)
  return () => {
    notificationListeners.delete(listener)
  }
}

export function notifyNotificationsChanged() {
  notificationListeners.forEach((listener) => {
    try {
      listener()
    } catch {
      // Ignore individual listener errors
    }
  })
}

export function notifyAllWorkspaceDataChanged() {
  notifyPersonalDataChanged()
  notifyTeamDataChanged()
  notifyNotificationsChanged()
}
