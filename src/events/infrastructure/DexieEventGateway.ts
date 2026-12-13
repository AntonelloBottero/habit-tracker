import { DexieBaseGateway } from "@/src/shared/infrastructure/gateways"
import { EventMapper, EventRawProps } from "../mappers/EventMapper"
import { EventProps } from "../domain/Event"
import { EventGateway } from "../contracts/gateways"
import Dexie from "dexie"

export class DexieEventGateway extends DexieBaseGateway<EventRawProps, EventProps> implements EventGateway {
    constructor(db: Dexie) {
        super(db, 'events', new EventMapper())
    }

    private _isoToDate(iso: string): string {
        return iso.split('T')[0]
    }

    public async findOverlapping(habitId: string | number, date: Date, eventIdToExclude?: string | number): Promise<EventProps | null> {
        const dateStr = this._isoToDate(date.toISOString())
        const item = await this._table
            .filter((item: EventRawProps) =>
                !item.deleted_at
                && item.habit_id === habitId
                && item.id !== eventIdToExclude
                && dateStr === this._isoToDate(item.date)
            )
            .first()
        return item ? this._mapper.toDomain(item) as EventProps : null
    }

    public async indexInRange(from: Date, to: Date): Promise<EventProps[]> {
        const isoFrom = from.toISOString()
        const isoTo = to.toISOString()
        const items = await this._table
            .filter((item: EventRawProps) =>
                item.date >= isoFrom
                && item.date <= isoTo
            )
            .reverse()
            .sortBy('created_at')
        return items.map(item => this._mapper.toDomain(item)) as EventProps[]
    }

    public async indexByHabitId(habitId: string | number): Promise<EventProps[]> {
        const items = await this._table
            .filter((item: EventRawProps) =>
                !item.deleted_at
                && item.habit_id === habitId
            )
            .reverse()
            .sortBy('created_at')
        return items.map(item => this._mapper.toDomain(item)) as EventProps[]
    }
}