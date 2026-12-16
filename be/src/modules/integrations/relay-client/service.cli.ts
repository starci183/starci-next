import { eachInOrder } from "@modules/platform/primitives"
import type { CliIo } from "./relay-client.contracts"
import { servicePlanOf, type ServiceHost } from "./service.policy"

/** Whether the start-at-login file of this user exists. */
export const isServiceInstalled = (host: ServiceHost): boolean => host.exists(servicePlanOf(host).path)

/** Runs the commands in order and says whether the last one worked. */
const runAll = async (host: ServiceHost, commands: ReadonlyArray<string>): Promise<boolean> => {
    let ok = true
    await eachInOrder(commands, async (command) => {
        ok = (await host.shell(command)) === 0
    })
    return ok
}

/** Makes the relay start by itself when this user logs in, with no admin right, and starts it now. */
export const installServiceCommand = async (io: CliIo, host: ServiceHost, yes: boolean): Promise<number> => {
    const plan = servicePlanOf(host)
    const question =
        "Relay se tu chay moi khi ban dang nhap may va chay yeu cau da ky cua StarCi ma khong hoi lai tung lan. Tiep tuc?"
    if (!yes && !(await io.confirm(question))) {
        io.out("Chua cai. Chay lai voi --yes neu ban muon bo qua cau hoi nay.")
        return 0
    }
    await runAll(host, plan.stop)
    host.write(plan.path, plan.content)
    if (!(await runAll(host, plan.start))) {
        io.err(`Da ghi ${plan.path} nhung chua khoi dong duoc ngay. Dang nhap lai may la Relay tu chay.`)
        return 1
    }
    io.out(`Da bat Relay tu chay khi dang nhap (${plan.where}). Tat bang: starci-relay uninstall-service`)
    return 0
}

/** Stops the relay and removes its start-at-login file. */
export const uninstallServiceCommand = async (io: CliIo, host: ServiceHost): Promise<number> => {
    const plan = servicePlanOf(host)
    if (!host.exists(plan.path)) {
        io.out("Relay chua duoc bat tu chay, khong co gi de go.")
        return 0
    }
    await runAll(host, plan.stop)
    host.remove(plan.path)
    if (host.platform === "linux") await host.shell("systemctl --user daemon-reload")
    io.out("Da tat Relay tu chay khi dang nhap.")
    return 0
}
