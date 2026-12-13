import { EventGateway } from "../contracts/gateways"
import { EventProps } from "../domain/Event"

export interface IndexEventsByHabitIdInputDTO {
    id: string | number
}
export type IndexEventsByHabitIdOutputDTO = EventProps[]

export class IndexEventsByHabitId {
    private _gateway: EventGateway

    constructor(gateway: EventGateway) {
        this._gateway = gateway
    }

    public async execute({ id }: IndexEventsByHabitIdInputDTO): Promise<IndexEventsByHabitIdOutputDTO> {
        if(!id) { return [] } // since Habit.eventIds exists and it may be empty, we abort safely if no events are linked to the habit

        return await this._gateway.indexByHabitId(id)
    }
}