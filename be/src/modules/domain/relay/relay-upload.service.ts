import { Injectable } from "@nestjs/common"
import type { DevicePrincipal } from "./relay.contracts"
import type { RelayUpload, UploadReceipt } from "./relay-feed.contracts"
import { RelayFeedService } from "./relay-feed.service"
import { isLabUploadKind } from "./relay-lab.policy"
import { RelayLabService } from "./relay-lab.service"

@Injectable()
/**
 * Routes relay uploads between lab state transitions and general feed storage.
 */
export class RelayUploadService {
    constructor(
        private readonly feed: RelayFeedService,
        private readonly lab: RelayLabService,
    ) {}

    /** Stores one upload of a device, routing lab upload kinds to the lab service. */
    upload(device: DevicePrincipal, upload: RelayUpload): Promise<UploadReceipt> {
        return isLabUploadKind(upload.kind) ? this.lab.upload(device, upload) : this.feed.upload(device, upload)
    }
}
