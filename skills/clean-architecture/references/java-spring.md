# Java / Spring Boot

## Reference layout

```
src/main/java/com/acme/app/
  domain/
    model/            Student.java, StudentId.java (record)
    exception/        StudentAlreadyRegisteredException.java
  application/
    port/in/          RegisterStudentUseCase.java
    port/out/         StudentRepository.java, NotificationSender.java
    usecase/          RegisterStudent.java   (implements RegisterStudentUseCase)
  adapter/
    in/web/           StudentController.java, dto/RegisterStudentRequest.java
    out/persistence/  StudentJpaEntity.java, StudentSpringDataRepository.java,
                      StudentPersistenceAdapter.java (implements StudentRepository),
                      StudentMapper.java
  config/             UseCaseConfig.java (@Bean wiring)
```

## Conventions

- Value objects as `record`, with validation in the compact constructor.
- `@Entity`, `@Table`, `@Column` only in `adapter/out/persistence`.
- Spring Data interfaces stay in the adapter; the use case only knows `StudentRepository`.
- Keep `application` free of Spring: wire use cases with `@Bean` in `config/`. If the project already annotates use cases with `@Service`, follow it.
- Time: inject `java.time.Clock` through the constructor (`Clock.fixed(...)` in tests) instead of writing a clock port; it already is the abstraction, and a port named `Clock` would clash with it.
- Transactions: put `@Transactional` on the inbound adapter or a config-level decorator. If the project already puts it on use cases, follow it.
- Domain exceptions mapped to HTTP in a `@RestControllerAdvice` in `adapter/in/web`.

## Enforce with ArchUnit

```java
@AnalyzeClasses(packages = "com.acme.app")
class ArchitectureTest {
    @ArchTest
    static final ArchRule layers = layeredArchitecture().consideringAllDependencies()
        .layer("Domain").definedBy("..domain..")
        .layer("Application").definedBy("..application..")
        .layer("Adapter").definedBy("..adapter..")
        .layer("Config").definedBy("..config..")
        .whereLayer("Adapter").mayOnlyBeAccessedByLayers("Config")
        .whereLayer("Application").mayOnlyBeAccessedByLayers("Adapter", "Config")
        .whereLayer("Domain").mayOnlyBeAccessedByLayers("Application", "Adapter", "Config");

    // adapter.in and adapter.out never call each other: they go through a use case
    @ArchTest
    static final ArchRule adaptersAreIndependent = slices().matching("..adapter.(*)..")
        .should().notDependOnEachOther();
}
```
