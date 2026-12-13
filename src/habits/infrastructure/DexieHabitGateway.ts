import { DexieBaseGateway } from "@/src/shared/infrastructure/gateways"
import { HabitMapper, HabitRawProps } from "../mappers/HabitMapper"
import { Habit, HabitProps } from "../domain/Habit"
import { HabitGateway } from "../contracts/gateways"
import Dexie from "dexie"

export class DexieHabitGateway extends DexieBaseGateway<HabitRawProps, HabitProps> implements HabitGateway {
    constructor(db: Dexie) {
        super(db, 'habits', new HabitMapper())
    }

    public async findByName(name: string, id?: string | number): Promise<HabitProps | null> {
        const trimmed = name?.trim()
        if(!trimmed) { return null }

        const item = await this._table
            .filter((item: HabitRawProps) =>
                !item.deleted_at
                && item.id !== id
                && trimmed === item.name.trim()
            )
            .first()
        return item ? this._mapper.toDomain(item) as HabitProps : null
    }

    public async indexManageables(): Promise<HabitProps[]> {
        const items = await this._table
        .orderBy('created_at')
        .filter((item: HabitRawProps) => {
            return !item.deleted_at &&
                Habit.isManageable(item.last_managed_at ? new Date(item.last_managed_at) : null);
        })
        .toArray()
        return items.map(item => this._mapper.toDomain(item)) as HabitProps[]
    }
}