import { EventMapper, EventRawProps } from "@/src/events/mappers/EventMapper"
import { HabitMapper, HabitRawProps } from "@/src/habits/mappers/HabitMapper"
import { IndexHabits } from "@/src/habits/use-cases/IndexHabits"
import { SlotMapper, SlotRawProps } from "@/src/slots/mappers/SlotMapper"
import { useState } from "react"
import { useInfrastructure } from "../infrastructure/InfrastructureContext"
import { IndexInRangeSlots } from "@/src/slots/use-cases/IndexInRangeSlots"
import { CalendarEvent } from "../contracts/formatters"
import { IndexInRangeEvents } from "@/src/events/use-cases/IndexInRangeEvents"
import { ShowEvent } from "@/src/events/use-cases/ShowEvent"
import { IndexEventsByHabitId } from "@/src/events/use-cases/IndexEventsByHabitId"

const eventMapper = new EventMapper()
const habitMapper = new HabitMapper()
const slotMapper = new SlotMapper()

export default function useCalendar() {
    // Init Infrastructure
    const { eventGateway, slotGateway, habitGateway } = useInfrastructure()

    // internal state
    const [habits, setHabits] = useState<HabitRawProps[]>([])
    const [slots, setSlots] = useState<SlotRawProps[]>([])
    const [events, setEvents] = useState<EventRawProps[]>([])

    async function indexEventables(from: string, to: string): Promise<void> {
        const fromDate = new Date(from)
        const toDate = new Date(to)

        // executed in parallel to allow transitions
        // TODO: manage abortController
        const [slotsResult, habitsResult, eventsResult] = await Promise.all([
            new IndexInRangeSlots(slotGateway).execute({ from: fromDate, to: toDate }),
            new IndexHabits(habitGateway).execute(),
            new IndexInRangeEvents(eventGateway).execute({ from: fromDate, to: toDate })
        ])
        setSlots(slotsResult.map(slot => slotMapper.toRaw(slot)))
        setHabits(habitsResult.map(habit => habitMapper.toRaw(habit)))
        setEvents(eventsResult.map(event => eventMapper.toRaw(event)))
    }

    const habitsWithSlots = habits.map((habit) => ({
        ...habit,
        slots: slots.filter(slot => slot.habit_id === habit.id)
    })).filter(habit => habit.slots.length)

    const calendarEvents: CalendarEvent[] = events
        .flatMap(event => {
        const habit = habits?.find(habit => habit.id === event.habit_id)
        if(!habit) { return [] }
        return [{
            ...event,
            id: String(event.id),
            habit,
            // fullcalendar compliant params
            title: habit.name,
            start: event.date,
            end: event.date, // TODO: change if end must be greater than start
            color: habit.color
        }]
        })

    // Utils
    async function showEvent(id: string | number): Promise<EventRawProps> { // we keep this in adapter since it deals with use cases
        const event = await new ShowEvent(eventGateway).execute(id)
        return eventMapper.toRaw(event)
    }

    async function indexHabitEvents(habit: HabitRawProps): Promise<EventRawProps[]> {
        try {
            const events = await new IndexEventsByHabitId(eventGateway).execute({ id: habit.id })
            return events.map(event => eventMapper.toRaw(event))
        } catch(error) {
            console.error(error)
        }
        return []
    }

    return {
        indexEventables,
        events: calendarEvents,
        habits: habitsWithSlots,
        showEvent,
        indexHabitEvents
    }
}