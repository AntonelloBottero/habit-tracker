import { Domain, DomainProps } from "@/src/shared/domain/Domain"

export type SlotProps = DomainProps & {
    habitId: string | number
    eventIds: (string | number)[]
    count: number
    completion: number
    // application fields
    activeFrom: Date // Date in which the slot is considered to be filled
    activeTo: Date // Date in which the slot expires and the habit is considered failed
}

export class Slot extends Domain {
    protected _props: SlotProps

    constructor(props: SlotProps) {
        super()

        this._validateResourceProps(props)

        if(!props.habitId) {
            throw new Error('Habit ID is required')
        }
        if(props.count < 1) {
            throw new Error('Slot has to be planned to happen at least one time')
        }
        if(props.completion < 0) {
            throw new Error('Slot completion must be a positive number')
        }
        if(!props.activeTo || isNaN(props.activeTo.getTime())) {
            throw new Error('Active to from must be a real date')
        }

        this._props = props
    }

    public addEventId(eventId: string | number): void {
        if(!eventId) {
            throw new Error('Event ID is required')
        }

        if(this._props.eventIds.includes(eventId)) {
            throw new Error('Event ID already exists in the slot')
        }
        if(this._props.completion === this._props.count) {
            throw new Error('Slot is already completed')
        }

        this._props.eventIds.push(eventId)
        this._props.completion = this._props.eventIds.length
    }

    // Getters
    public toPrimitives(): Readonly<SlotProps> {
        return Object.freeze({...this._props})
    }
}