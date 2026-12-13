import { HabitProps } from '@/src/habits/domain/Habit'
import { HabitGateway } from '@/src/habits/contracts/gateways'
import { StoreHabit } from '@/src/habits/use-cases/StoreHabit'
import { UpdateHabit } from '@/src/habits/use-cases/UpdateHabit'
import { DeleteHabit } from '@/src/habits/use-cases/DeleteHabit'
import { ShowHabit } from '@/src/habits/use-cases/ShowHabit'
import { IndexHabits } from '@/src/habits/use-cases/IndexHabits'
import { ShiftManagedHabits } from '@/src/habits/use-cases/ShiftManagedHabits'
import { EventProps } from '@/src/events/domain/Event'
import { EventGateway } from '@/src/events/contracts/gateways'
import { StoreEvent } from '@/src/events/use-cases/StoreEvent'
import { UpdateEvent } from '@/src/events/use-cases/UpdateEvent'
import { DeleteEvent } from '@/src/events/use-cases/DeleteEvent'
import { SlotGateway } from '@/src/slots/contracts/gateways'
import { StoreMonthlySlots } from '@/src/slots/use-cases/StoreMonthlySlots'
import { IndexInRangeSlots } from '@/src/slots/use-cases/IndexInRangeSlots'
import { IndexEventableSlots } from '@/src/slots/use-cases/IndexEventableSlots'
import { UserProps } from '@/src/users/domain/User'
import { UserGateway } from '@/src/users/contracts/gateways'
import { StoreUser } from '@/src/users/use-cases/StoreUser'
import { UpdateUser } from '@/src/users/use-cases/UpdateUser'
import { UpdateUserOption } from '@/src/users/use-cases/UpdateUserOption'

const habitProps: HabitProps = {
  id: 1,
  userId: 10,
  type: 'good',
  name: 'Drink water',
  color: '#123456',
  granularity: 'daily',
  includeWeekends: true,
  granularityTimes: 1,
  enoughAmount: '2 liters',
  lastManagedAt: null,
  createdAt: null,
  updatedAt: null,
  deletedAt: null,
}

function habitGateway(overrides: Partial<HabitGateway> = {}): jest.Mocked<HabitGateway> {
  return {
    show: jest.fn(), index: jest.fn(), indexByIds: jest.fn(), generateId: jest.fn(() => 1),
    getUserId: jest.fn(async () => 10), store: jest.fn(), bulkStore: jest.fn(), update: jest.fn(),
    bulkUpdate: jest.fn(), delete: jest.fn(), findByName: jest.fn(async () => null),
    indexManageables: jest.fn(async () => []), ...overrides,
  } as unknown as jest.Mocked<HabitGateway>
}

function eventGateway(overrides: Partial<EventGateway> = {}): jest.Mocked<EventGateway> {
  return {
    show: jest.fn(), index: jest.fn(), indexByIds: jest.fn(), generateId: jest.fn(() => 2),
    getUserId: jest.fn(async () => 10), store: jest.fn(), bulkStore: jest.fn(), update: jest.fn(),
    bulkUpdate: jest.fn(), delete: jest.fn(), findOverlapping: jest.fn(async () => null),
    indexInRange: jest.fn(async () => []), indexByHabitId: jest.fn(async () => []), ...overrides,
  } as unknown as jest.Mocked<EventGateway>
}

function slotGateway(overrides: Partial<SlotGateway> = {}): jest.Mocked<SlotGateway> {
  let id = 100
  return {
    show: jest.fn(), index: jest.fn(), indexByIds: jest.fn(), generateId: jest.fn(() => id++),
    getUserId: jest.fn(async () => 10), store: jest.fn(), bulkStore: jest.fn(), update: jest.fn(),
    bulkUpdate: jest.fn(), delete: jest.fn(), indexEventables: jest.fn(async () => []),
    indexInRange: jest.fn(async () => []), ...overrides,
  } as unknown as jest.Mocked<SlotGateway>
}

function userGateway(overrides: Partial<UserGateway> = {}): jest.Mocked<UserGateway> {
  return {
    show: jest.fn(), index: jest.fn(), indexByIds: jest.fn(), generateId: jest.fn(() => 'user-1'),
    getUserId: jest.fn(async () => 'user-1'), store: jest.fn(), bulkStore: jest.fn(), update: jest.fn(),
    bulkUpdate: jest.fn(), delete: jest.fn(), ...overrides,
  } as unknown as jest.Mocked<UserGateway>
}

describe('Habit use cases', () => {
  test('StoreHabit validates uniqueness and stores a complete domain resource', async () => {
    const gateway = habitGateway()
    gateway.store.mockImplementation(async values => values)

    const result = await new StoreHabit(gateway).execute({
      type: 'good', name: '  Drink water  ', color: '#123456', granularity: 'daily',
      includeWeekends: true, granularityTimes: 1, enoughAmount: '2 liters', lastManagedAt: null,
      createdAt: null, updatedAt: null, deletedAt: null,
    })

    expect(gateway.findByName).toHaveBeenCalledWith('Drink water')
    expect(gateway.store).toHaveBeenCalledWith(expect.objectContaining({ id: 1, userId: 10, name: '  Drink water  ', lastManagedAt: null }))
    expect(result.id).toBe(1)

    gateway.findByName.mockResolvedValue(habitProps)
    await expect(new StoreHabit(gateway).execute({
      type: 'good', name: 'Drink water', color: '#123456', granularity: 'daily', includeWeekends: true,
      granularityTimes: 1, enoughAmount: '', lastManagedAt: null, createdAt: null, updatedAt: null, deletedAt: null,
    })).rejects.toThrow("A habit with name 'Drink water' already exists.")
  })

  test('UpdateHabit merges and validates, and rejects duplicates or missing habits', async () => {
    const gateway = habitGateway({ show: jest.fn(async () => habitProps), update: jest.fn(async (_id, values) => values) })

    const result = await new UpdateHabit(gateway).execute(1, { name: 'Hydrate', granularityTimes: 3 })
    expect(result.name).toBe('Hydrate')
    expect(result.granularityTimes).toBe(1) // daily granularity accepts only 1

    gateway.findByName.mockResolvedValue({ ...habitProps, id: 2 })
    await expect(new UpdateHabit(gateway).execute(1, { name: 'Existing habit' })).rejects.toThrow("A habit with name 'Existing habit' already exists.")

    gateway.show.mockResolvedValue(null)
    await expect(new UpdateHabit(gateway).execute(99, { name: 'Missing' })).rejects.toThrow("The habit to be edited doesn't exists.")
  })

  test('ShowHabit and DeleteHabit use stored-resource validation', async () => {
    const gateway = habitGateway({ show: jest.fn(async () => habitProps), delete: jest.fn(async () => undefined) })
    await expect(new ShowHabit(gateway).execute(1)).resolves.toEqual(habitProps)
    await expect(new DeleteHabit(gateway).execute(1)).resolves.toBeUndefined()
    expect(gateway.delete).toHaveBeenCalledWith(1)

    gateway.show.mockResolvedValue(null)
    await expect(new ShowHabit(gateway).execute(2)).rejects.toThrow("The habit to be shown doesn't exists.")
    await expect(new DeleteHabit(gateway).execute(2)).rejects.toThrow("The habit to be deleted doesn't exists.")
  })

  test('Index and manageable-index use cases delegate to the gateway', async () => {
    const gateway = habitGateway({ index: jest.fn(async () => [habitProps]), indexManageables: jest.fn(async () => [habitProps]) })
    await expect(new IndexHabits(gateway).execute()).resolves.toEqual([habitProps])
    await expect(new (await import('@/src/habits/use-cases/IndexManageableHabits')).IndexManageableHabits(gateway).execute()).resolves.toEqual([habitProps])
  })

  test('ShiftManagedHabits sets the end-of-month date and bulk updates habits', async () => {
    const gateway = habitGateway()
    await new ShiftManagedHabits(gateway).execute({ habits: [habitProps], date: new Date(2026, 11, 13) })

    expect(gateway.bulkUpdate).toHaveBeenCalledWith([
      expect.objectContaining({ id: 1, lastManagedAt: new Date(2026, 11, 31, 23, 59, 59) }),
    ])

    gateway.bulkUpdate.mockClear()
    await new ShiftManagedHabits(gateway).execute({ habits: [] })
    expect(gateway.bulkUpdate).not.toHaveBeenCalled()
  })
})

describe('Event use cases', () => {
  const eventProps: EventProps = {
    id: 2, habitId: 1, date: new Date('2026-12-13'), completed: 1,
    createdAt: null, updatedAt: null, deletedAt: null,
  }

  test('StoreEvent rejects overlap and stores when clear', async () => {
    const gateway = eventGateway({ store: jest.fn(async values => values) })
    gateway.findOverlapping.mockResolvedValue(eventProps)
    await expect(new StoreEvent(gateway).execute(eventProps)).rejects.toThrow('Another event with same habit already exists in this day.')

    gateway.findOverlapping.mockResolvedValue(null)
    const result = await new StoreEvent(gateway).execute({ habitId: 1, date: new Date('2026-12-14'), completed: 1, createdAt: null, updatedAt: null, deletedAt: null })
    expect(result).toEqual(expect.objectContaining({ id: 2, habitId: 1 }))
  })

  test('UpdateEvent validates existence and overlap before updating', async () => {
    const gateway = eventGateway({
      show: jest.fn(async () => eventProps),
      update: jest.fn(async (_id, values) => values),
    })

    const result = await new UpdateEvent(gateway).execute(2, { completed: 3 })
    expect(result.completed).toBe(3)

    gateway.show.mockResolvedValue(null)
    await expect(new UpdateEvent(gateway).execute(99, { completed: 2 })).rejects.toThrow("The event to be updated doesn't exists.")

    gateway.show.mockResolvedValue(eventProps)
    gateway.findOverlapping.mockResolvedValue(eventProps)
    await expect(new UpdateEvent(gateway).execute(2, { completed: 2 })).rejects.toThrow('Another event with same habit already exists in this day.')
  })

  test('DeleteEvent validates existence before deletion', async () => {
    const gateway = eventGateway({ show: jest.fn(async () => eventProps), delete: jest.fn(async () => undefined) })
    await expect(new DeleteEvent(gateway).execute(2)).resolves.toBeUndefined()
    gateway.show.mockResolvedValue(null)
    await expect(new DeleteEvent(gateway).execute(99)).rejects.toThrow("The event to be deleted doesn't exists.")
  })
})

describe('Slot use cases', () => {
  test('StoreMonthlySlots creates domain-valid slots and delegates bulkStore', async () => {
    const gateway = slotGateway({ bulkStore: jest.fn(async () => undefined) })
    await new StoreMonthlySlots(gateway).execute({
      habits: [habitProps],
      date: new Date(2026, 11, 13),
    })

    expect(gateway.bulkStore).toHaveBeenCalled()
    const slots = (gateway.bulkStore as jest.Mock).mock.calls[0][0]
    expect(slots.length).toBeGreaterThan(0)
    expect(slots[0]).toEqual(expect.objectContaining({ habitId: 1, count: 1, completion: 0, eventIds: [] }))
  })

  test('range and eventable slot queries delegate to gateway', async () => {
    const from = new Date('2026-12-01')
    const to = new Date('2026-12-31')
    const gateway = slotGateway()

    await new IndexInRangeSlots(gateway).execute({ from, to })
    expect(gateway.indexInRange).toHaveBeenCalledWith(from, to)

    await new IndexEventableSlots(gateway).execute({ date: from })
    expect(gateway.indexEventables).toHaveBeenCalledWith(from)
  })
})

describe('User use cases', () => {
  const userProps: UserProps = {
    id: 'user-1', name: 'Antonello', options: { colors: ['#123456'] },
    createdAt: null, updatedAt: null, deletedAt: null,
  }

  test('StoreUser creates default options and stores the user', async () => {
    const gateway = userGateway({ store: jest.fn(async values => values) })
    const result = await new StoreUser(gateway).execute({
      name: 'Antonello', createdAt: null, updatedAt: null, deletedAt: null,
    })

    expect(result).toEqual(expect.objectContaining({ id: 'user-1', name: 'Antonello', options: { colors: [] } }))
  })

  test('UpdateUser preserves options and rejects missing users', async () => {
    const gateway = userGateway({
      show: jest.fn(async () => userProps),
      update: jest.fn(async (_id, values) => values),
    })

    const result = await new UpdateUser(gateway).execute('user-1', {
      name: 'Tony', createdAt: null, updatedAt: null, deletedAt: null,
    })
    expect(result.options).toEqual(userProps.options)

    gateway.show.mockResolvedValue(null)
    await expect(new UpdateUser(gateway).execute('missing', {
      name: 'Missing', createdAt: null, updatedAt: null, deletedAt: null,
    })).rejects.toThrow("The user to be edited doesn't exists.")
  })

  test('UpdateUserOption updates one option without losing other user fields', async () => {
    const gateway = userGateway({
      show: jest.fn(async () => userProps),
      update: jest.fn(async (_id, values) => values),
    })

    const result = await new UpdateUserOption(gateway).execute('user-1', { key: 'colors', value: ['#fff'] })
    expect(result.options.colors).toEqual(['#fff'])
  })
})
