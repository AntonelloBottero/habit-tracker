import { useInfrastructure } from "@/src/shared/infrastructure/InfrastructureContext"
import { EventMapper, EventRawProps } from "../mappers/EventMapper"
import useForm, { validators } from "@/src/shared/infrastructure/useForm"
import { HabitMapper, HabitRawProps } from "@/src/habits/mappers/HabitMapper"
import { IndexEventableSlots } from "@/src/slots/use-cases/IndexEventableSlots"
import { IndexHabitsByIds } from "@/src/habits/use-cases/IndexHabitsByIds"
import { EventProps } from "../domain/Event"
import { useRef, useState } from "react"
import { ShowEvent } from "../use-cases/ShowEvent"
import { HabitProps } from "@/src/habits/domain/Habit"
import { StoreEvent, StoreEventInputDTO } from "../use-cases/StoreEvent"
import { UpdateEvent, UpdateEventInputDTO } from "../use-cases/UpdateEvent"
import { DeleteEvent } from "../use-cases/DeleteEvent"
import { SlotMapper, SlotRawProps } from "@/src/slots/mappers/SlotMapper"
import { SlotProps } from "@/src/slots/domain/Slot"
import { AddEventIdToSlot } from "@/src/slots/use-cases/AddEventIdToSlot"

interface Params {
    onSave?: (vales: EventRawProps) => never | void
    onDelete?: () => never | void
}

export type EventableHabit = HabitRawProps & { slot: SlotRawProps }

// Form - outside to prevent reinit at every rerender
const defaultValues: Omit<EventRawProps, 'id' | 'created_at' | 'updated_at' | 'deleted_at'> & { slot_id: number | string } = {
    habit_id: '',
    slot_id: '',
    date: '',
    completed: 0
}
const rules = {
    habit_id: [validators.required],
    slot_id: [validators.required],
    date: [validators.required],
    completed: [validators.numeric]
}

// init mapper - outside to prevent reinit at every rerender
const eventMapper = new EventMapper()
const habitMapper = new HabitMapper()
const slotMapper = new SlotMapper()

export default function useEventsCrud({ onSave, onDelete }: Params) {
    // Init Infrastructure
    const { eventGateway, slotGateway, habitGateway } = useInfrastructure()

    // Internal state - useState to allow ui to be rerendered accordingly
    const [eventableHabits, setEventableHabits] = useState<EventableHabit[] | []>([])
    const [storedEvent, setStoredEvent] = useState<EventProps | null>(null) // in case we are editing an existing habit we save it here
    const [loadingSave, setLoadingSave] = useState<boolean>(false)
    const [loadingDelete, setLoadingDelete] = useState<boolean>(false)

    // Form
    const form = useForm({ defaultValues, rules, onSubmit })

    // Utils
    const isNew = !storedEvent?.id
    async function indexEventableHabits(date: Date): Promise<void> {
        const slots = await new IndexEventableSlots(slotGateway).execute({ date })
        console.log('slots', slots)

        const habitIds = [...(new Set(slots.map(slot => slot.habitId)))]
        const habits = await new IndexHabitsByIds(habitGateway).execute({ ids: habitIds })
        setEventableHabits(habits.map(habit => ({
            ...habitMapper.toRaw(habit),
            slot: slotMapper.toRaw(slots.find(slot => slot.habitId === habit.id) as SlotProps)
        })))
    }

    const selectedHabit = eventableHabits.find(habit => habit.id === form.model.habit_id)

    // Actions
    function store(values?: Partial<EventRawProps>) {
        const valuesWithDefaults = {...values, date: values?.date ?? new Date().toISOString()}
        form.init(valuesWithDefaults)
        setStoredEvent(null)
        // date never changes by user interaction, is only inited. so we fetch the eventableHabits once every init
        indexEventableHabits(new Date(valuesWithDefaults.date))
    }

    async function update(id: string | number) {
        try {
            const _storedEvent = await new ShowEvent(eventGateway).execute(id)
            form.init(eventMapper.toRaw(_storedEvent))
            setStoredEvent(_storedEvent)
            // date never changes by user interaction, is only inited. so we fetch the eventableHabits once every init
            indexEventableHabits(new Date(_storedEvent.date))
        } catch(error) {
            console.error(error)
        }
    }

    function changeHabit(eventableHabit: EventableHabit) {
        form.changeField('habit_id', eventableHabit.id)
        form.changeField('slot_id', eventableHabit.slot.id)
    }

    async function onSubmit() {
        setLoadingSave(true)
        try {
            let values
            if(isNew) {
                values = await new StoreEvent(eventGateway).execute(eventMapper.toDomain(form.model) as StoreEventInputDTO)
                await new AddEventIdToSlot(slotGateway).execute({ slotId: form.model.slot_id, eventId: values.id })
            } else {
                values = await new UpdateEvent(eventGateway).execute(storedEvent.id, eventMapper.toDomain(form.model) as UpdateEventInputDTO)
            }
            if(onSave) {
                onSave(eventMapper.toRaw(values))
            }
        } catch(error) {
            console.error(error)
        }
        setLoadingSave(false)
    }

    // Delete
    // we delegate confirmation flows to ui components
    async function deleteEvent(eventId?: string | number) { // eventId to delete an event that has not been internally registered
        if(!eventId && isNew) { return undefined }

        setLoadingDelete(true)
        try {
            await new DeleteEvent(eventGateway).execute(storedEvent?.id || eventId as string | number) // storedEvent is prioritized to an external event's id
            if(onDelete) {
                onDelete()
            }
        } catch(error) {
            console.error(error)
        }
        setLoadingDelete(false)
    }

    return {
        form,
        store,
        update,
        changeHabit,
        deleteEvent,
        loadingSave,
        loadingDelete,
        isNew,
        eventableHabits,
        selectedHabit
    }
}