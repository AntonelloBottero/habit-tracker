import { SlotGateway } from "../contracts/gateways"
import { Slot } from "../domain/Slot"

export interface AddEventIdToSlotInputDTO {
    slotId: string | number
    eventId: string | number
}

export class AddEventIdToSlot {
    private _gateway: SlotGateway

    constructor(gateway: SlotGateway) {
        this._gateway = gateway
    }

    public async execute({ slotId, eventId }: AddEventIdToSlotInputDTO): Promise<void>  {
        const storedSlot = await this._gateway.show(slotId)
        if(!storedSlot) {
            throw new Error(`The slot to be updated doesn't exists.`)
        }

        const slot = new Slot(storedSlot)
        slot.addEventId(eventId)

        await this._gateway.update(slotId, slot.toPrimitives())
    }
}