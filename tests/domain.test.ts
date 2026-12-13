import { Domain, DomainProps } from '@/src/shared/domain/Domain'
import { Habit, HabitProps } from '@/src/habits/domain/Habit'
import { Event, EventProps } from '@/src/events/domain/Event'
import { Slot, SlotProps } from '@/src/slots/domain/Slot'
import { User, UserProps } from '@/src/users/domain/User'

class TestDomain extends Domain {
  protected _props: DomainProps

  constructor(props: DomainProps) {
    super()
    this._validateResourceProps(props)
    this._props = props
  }
}

const validDates = {
  createdAt: new Date('2026-01-01T10:00:00'),
  updatedAt: new Date('2026-01-02T10:00:00'),
  deletedAt: null,
}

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
  ...validDates,
}

describe('Domain entities', () => {
  describe('Domain resource validation', () => {
    test('accepts a valid resource and freezes primitives in entities', () => {
      expect(() => new TestDomain({ id: 'resource-1', createdAt: null, updatedAt: null, deletedAt: null })).not.toThrow()

      const habit = new Habit(habitProps)
      const primitives = habit.toPrimitives()
      expect(Object.isFrozen(primitives)).toBe(true)
      expect(primitives.name).toBe('Drink water')
    })

    test('rejects missing IDs and invalid resource dates', () => {
      expect(() => new TestDomain({ id: '', createdAt: null, updatedAt: null, deletedAt: null }))
        .toThrow('Resource ID is required')
      expect(() => new TestDomain({ id: 1, createdAt: new Date('invalid'), updatedAt: null, deletedAt: null }))
        .toThrow('Created at must be a real date')
    })
  })

  describe('Habit', () => {
    test('validates required properties', () => {
      expect(() => new Habit({ ...habitProps, userId: '' })).toThrow('User ID is required')
      expect(() => new Habit({ ...habitProps, type: 'other' as 'good' })).toThrow('Type is neither good nor bad')
      expect(() => new Habit({ ...habitProps, name: '   ' })).toThrow('Name not set')
      expect(() => new Habit({ ...habitProps, granularity: 'hourly' as 'daily' })).toThrow('Granularity not supported')
    })

    test('adjusts unsupported granularity counts and validates manage date', () => {
      const weekly = new Habit({ ...habitProps, granularity: 'weekly', granularityTimes: 99 })
      expect(weekly.toPrimitives().granularityTimes).toBe(1)

      const normalizedNaN = new Habit({ ...habitProps, granularityTimes: Number.NaN })
      expect(normalizedNaN.toPrimitives().granularityTimes).toBe(1)
      expect(() => new Habit({ ...habitProps, lastManagedAt: new Date('invalid') })).toThrow('manage from must be a real date')
    })

    test('exposes allowed counts and calculates manageability', () => {
      expect(Habit.getAllowedGranularityTimes('daily')).toEqual([1])
      expect(Habit.getAllowedGranularityTimes('weekly')).toEqual([1, 2, 3])
      expect(Habit.getAllowedGranularityTimes('monthly')).toEqual([1, 2, 3, 4, 5])
      expect(Habit.getAllowedGranularityTimes('yearly')).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
      expect(Habit.isManageable(null)).toBe(true)

      jest.useFakeTimers().setSystemTime(new Date(2026, 11, 13, 12))
      expect(Habit.isManageable(new Date(2026, 10, 30))).toBe(true)
      expect(Habit.isManageable(new Date(2026, 11, 1))).toBe(false)
      jest.useRealTimers()
    })
  })

  describe('Event', () => {
    test('creates a valid event and rejects invalid fields', () => {
      const props: EventProps = { id: 2, habitId: 1, date: new Date('2026-12-13'), completed: 1, ...validDates }
      expect(new Event(props).toPrimitives()).toEqual(props)

      expect(() => new Event({ ...props, habitId: '' })).toThrow('Habit ID is required')
      expect(() => new Event({ ...props, date: new Date('invalid') })).toThrow('Event Date must be a real date')
      expect(() => new Event({ ...props, completed: 0 })).toThrow('Event completion must be a positive number')
    })
  })

  describe('Slot', () => {
    test('creates a valid slot and rejects invalid fields', () => {
      const props: SlotProps = {
        id: 3,
        habitId: 1,
        eventIds: [8],
        count: 2,
        completion: 1,
        activeFrom: new Date('2026-12-01'),
        activeTo: new Date('2026-12-31'),
        ...validDates,
      }
      expect(new Slot(props).toPrimitives()).toEqual(props)

      expect(() => new Slot({ ...props, habitId: '' })).toThrow('Habit ID is required')
      expect(() => new Slot({ ...props, count: 0 })).toThrow('Slot has to be planned to happen at least one time')
      expect(() => new Slot({ ...props, completion: -1 })).toThrow('Slot completion must be a positive number')
      expect(() => new Slot({ ...props, activeTo: new Date('invalid') })).toThrow('Active to from must be a real date')
    })
  })

  describe('User', () => {
    test('creates a valid user and validates ID, name, and options', () => {
      const props: UserProps = { id: 'user-1', name: 'Antonello', options: { colors: ['#123456'] }, ...validDates }
      const user = new User(props)
      expect(user.id).toBe('user-1')
      expect(user.options).toEqual({ colors: ['#123456'] })

      expect(() => new User({ ...props, id: '' })).toThrow('Resource ID is required')
      expect(() => new User({ ...props, name: '' })).toThrow('User name is required')
      expect(() => new User({ ...props, options: { theme: 'dark' } as unknown as UserProps['options'] }))
        .toThrow('User options are not compliant')
    })
  })
})
